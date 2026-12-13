import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { AuthActionError, isRepeatedSignupResult, normalizeEmail, normalizeOtpCode, toAuthActionError, validatePasswordInput } from './lib/authErrors';
import { getSupabaseClient, supabase, type BookingSession } from './lib/supabase';

export type EmailAuthMode = 'sign-in' | 'sign-up';
export type PendingAuthAction = EmailAuthMode | 'verify-email' | 'resend-code' | 'request-recovery' | 'reset-password' | 'sign-out' | null;
export type AuthOutcome = 'signed-in' | 'verify-signup' | 'verify-unconfirmed' | 'existing-account';
type AuthState = {
  session: Session | null | undefined;
  bookingSession: BookingSession | null;
  pending: PendingAuthAction;
};

export function useAuthSession() {
  const [state, setState] = useState<AuthState>({ session: supabase ? undefined : null, bookingSession: null, pending: null });
  const [recoveryInProgress, setRecoveryInProgress] = useState(false);
  const recoveryRef = useRef(false);
  const current = useRef(state);
  const bookingController = useRef<AbortController | null>(null);

  const publish = useCallback((session: AuthState['session'], pending: PendingAuthAction) => {
    const rawUser = pending === null && !recoveryRef.current ? session?.user : undefined;
    const user = rawUser && !rawUser.is_anonymous ? rawUser : undefined;
    const userEmail = user ? (user.email ?? null) : null;
    let bookingSession = current.current.bookingSession;
    if (bookingSession && (bookingSession.userId !== user?.id || bookingSession.isAnonymous !== false || (bookingSession.email ?? null) !== userEmail)) {
      bookingController.current?.abort(); bookingController.current = null; bookingSession = null;
    }
    if (user && !bookingSession) {
      const controller = new AbortController(); bookingController.current = controller;
      bookingSession = { userId: user.id, isAnonymous: false, email: userEmail, signal: controller.signal };
    }
    const next = { session, bookingSession, pending };
    current.current = next; setState(next);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { auth } = supabase; let receivedSession = false;
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' && receivedSession) return;
      receivedSession = true; publish(session, current.current.pending);
    });
    let disposed = false;
    const syncRefresh = () => AppState.currentState === 'active' ? void auth.startAutoRefresh() : void auth.stopAutoRefresh();
    const appStateSubscription = Platform.OS !== 'web' ? AppState.addEventListener('change', syncRefresh) : null;
    if (appStateSubscription) void auth.initialize().then(() => { if (!disposed) syncRefresh(); });
    return () => {
      disposed = true; subscription.unsubscribe();
      if (appStateSubscription) { appStateSubscription.remove(); void auth.stopAutoRefresh(); }
      bookingController.current?.abort(); bookingController.current = null;
      current.current = { ...current.current, bookingSession: null };
    };
  }, [publish]);

  const runEmailAuth = useCallback(async <Result,>(action: Exclude<PendingAuthAction, 'sign-out' | null>, operation: (auth: ReturnType<typeof getSupabaseClient>['auth']) => Promise<Result>): Promise<Result> => {
    const { pending, session } = current.current;
    if (pending || session === undefined) throw new AuthActionError('Please wait and try again.');
    const { auth } = getSupabaseClient(); publish(session, action);
    try { return await operation(auth); } finally { publish(current.current.session, null); }
  }, [publish]);

  const authenticate = useCallback((action: EmailAuthMode, email: string, password: string): Promise<AuthOutcome> =>
    runEmailAuth(action, async (auth) => {
      const credentials = { email: normalizeEmail(email), password };
      const { data, error } = action === 'sign-in' ? await auth.signInWithPassword(credentials) : await auth.signUp(credentials);
      if (action === 'sign-in' && error?.code === 'email_not_confirmed') return 'verify-unconfirmed';
      if (error) throw toAuthActionError(error, action);
      if (action === 'sign-up' && isRepeatedSignupResult(data.user, data.session)) return 'existing-account';
      return data.session ? 'signed-in' : 'verify-signup';
    }), [runEmailAuth]);

  const verifyEmail = useCallback((email: string, token: string) => runEmailAuth('verify-email', async auth => {
    const { data, error } = await auth.verifyOtp({ email: normalizeEmail(email), token: normalizeOtpCode(token), type: 'email' });
    if (error) throw toAuthActionError(error, 'verify-email');
    if (!data.session) throw new AuthActionError('Couldn’t sign in. Please try again.');
  }), [runEmailAuth]);

  const resendEmailCode = useCallback((email: string) => runEmailAuth('resend-code', async auth => {
    const { error } = await auth.resend({ email: normalizeEmail(email), type: 'signup' });
    if (error) throw toAuthActionError(error, 'resend-code');
  }), [runEmailAuth]);

  const requestPasswordReset = useCallback((email: string) => runEmailAuth('request-recovery', async auth => {
    const { error } = await auth.resetPasswordForEmail(normalizeEmail(email));
    if (error) throw toAuthActionError(error, 'request-recovery');
  }), [runEmailAuth]);

  const completePasswordReset = useCallback((email: string, token: string, newPassword: string) => runEmailAuth('reset-password', async auth => {
    const validation = validatePasswordInput(newPassword, 'recovery');
    if (validation) throw new AuthActionError(validation);
    if (!recoveryRef.current) {
      const { error } = await auth.verifyOtp({ email: normalizeEmail(email), token: normalizeOtpCode(token), type: 'recovery' });
      if (error) throw toAuthActionError(error, 'reset-password');
      recoveryRef.current = true; setRecoveryInProgress(true);
    }
    const { error } = await auth.updateUser({ password: newPassword });
    if (error) throw toAuthActionError(error, 'reset-password');
    recoveryRef.current = false; setRecoveryInProgress(false);
    publish(current.current.session, null);
  }), [publish, runEmailAuth]);

  const cancelPasswordReset = useCallback(async () => {
    if (!recoveryRef.current) return;
    recoveryRef.current = false; setRecoveryInProgress(false);
    const { auth } = getSupabaseClient();
    await auth.signOut({ scope: 'local' });
    publish(null, null);
  }, [publish]);

  const signOut = useCallback(async () => {
    const { pending, session } = current.current;
    if (pending || !session || session.user.is_anonymous) return;
    const { auth } = getSupabaseClient(); publish(session, 'sign-out');
    try { const { error } = await auth.signOut({ scope: 'local' }); if (error && current.current.session) throw toAuthActionError(error, 'sign-out'); }
    finally { publish(current.current.session, null); }
  }, [publish]);

  return { ...state, recoveryInProgress, authenticate, verifyEmail, resendEmailCode, requestPasswordReset, completePasswordReset, cancelPasswordReset, signOut };
}
