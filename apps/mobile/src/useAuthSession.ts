import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient, supabase, type BookingSession } from './lib/supabase';

export type EmailAuthMode = 'sign-in' | 'sign-up';
export type PendingAuthAction = EmailAuthMode | 'verify-email' | 'resend-code' | 'sign-out' | null;
type AuthState = {
  session: Session | null | undefined;
  bookingSession: BookingSession | null;
  pending: PendingAuthAction;
};

export function useAuthSession() {
  const [state, setState] = useState<AuthState>({
    session: supabase ? undefined : null,
    bookingSession: null,
    pending: null,
  });
  const current = useRef(state);
  const bookingController = useRef<AbortController | null>(null);

  const publish = useCallback((session: AuthState['session'], pending: PendingAuthAction) => {
    const rawUser = pending === null ? session?.user : undefined;
    const user = rawUser && !rawUser.is_anonymous ? rawUser : undefined;
    const userEmail = user ? (user.email ?? null) : null;
    let bookingSession = current.current.bookingSession;

    if (bookingSession && (
      bookingSession.userId !== user?.id ||
      bookingSession.isAnonymous !== false ||
      (bookingSession.email ?? null) !== userEmail
    )) {
      bookingController.current?.abort();
      bookingController.current = null;
      bookingSession = null;
    }

    if (user && !bookingSession) {
      const controller = new AbortController();
      bookingController.current = controller;
      bookingSession = {
        userId: user.id,
        isAnonymous: false,
        email: userEmail,
        signal: controller.signal,
      };
    }

    const next = { session, bookingSession, pending };
    current.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { auth } = supabase;
    let receivedSession = false;
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' && receivedSession) return;
      receivedSession = true;
      publish(session, current.current.pending);
    });

    let disposed = false;
    const syncRefresh = () => {
      if (AppState.currentState === 'active') {
        void auth.startAutoRefresh();
      } else {
        void auth.stopAutoRefresh();
      }
    };
    const appStateSubscription = Platform.OS !== 'web'
      ? AppState.addEventListener('change', syncRefresh)
      : null;

    if (appStateSubscription) {
      void auth.initialize().then(() => {
        if (!disposed) syncRefresh();
      });
    }

    return () => {
      disposed = true;
      subscription.unsubscribe();
      if (appStateSubscription) {
        appStateSubscription.remove();
        void auth.stopAutoRefresh();
      }
      bookingController.current?.abort();
      bookingController.current = null;
      current.current = { ...current.current, bookingSession: null };
    };
  }, [publish]);

  const runEmailAuth = useCallback(async <Result,>(
    action: Exclude<PendingAuthAction, 'sign-out' | null>,
    operation: (auth: ReturnType<typeof getSupabaseClient>['auth']) => Promise<Result>,
  ): Promise<Result> => {
    const { pending, session } = current.current;
    if (pending || session === undefined) throw new Error('Please wait and try again.');

    const { auth } = getSupabaseClient();
    publish(session, action);
    try {
      return await operation(auth);
    } finally {
      publish(current.current.session, null);
    }
  }, [publish]);

  const authenticate = useCallback((action: EmailAuthMode, email: string, password: string) =>
    runEmailAuth(action, async (auth) => {
      const credentials = { email, password };
      const { data, error } = action === 'sign-in'
        ? await auth.signInWithPassword(credentials)
        : await auth.signUp(credentials);
      if (action === 'sign-in' && error?.code === 'email_not_confirmed') return false;
      if (error) throw error;
      return data.session !== null;
    }), [runEmailAuth]);

  // The Confirm sign up template delivers the code as {{ .Token }}.
  const verifyEmail = useCallback((email: string, token: string) =>
    runEmailAuth('verify-email', async (auth) => {
      const { data, error } = await auth.verifyOtp({ email, token, type: 'email' });
      if (error?.code === 'otp_expired') {
        throw new Error('This code is invalid or has expired. Check the code or request a new one.');
      }
      if (error) throw error;
      if (!data.session) throw new Error('Couldn’t sign in. Please try again.');
    }), [runEmailAuth]);

  const resendEmailCode = useCallback((email: string) =>
    runEmailAuth('resend-code', async (auth) => {
      const { error } = await auth.resend({ email, type: 'signup' });
      if (error) throw error;
    }), [runEmailAuth]);

  const signOut = useCallback(async () => {
    const { pending, session } = current.current;
    if (pending || !session || session.user.is_anonymous) return;

    const { auth } = getSupabaseClient();
    publish(session, 'sign-out');
    try {
      const { error } = await auth.signOut({ scope: 'local' });
      if (error && current.current.session) throw error;
    } finally {
      publish(current.current.session, null);
    }
  }, [publish]);

  return { ...state, authenticate, verifyEmail, resendEmailCode, signOut };
}
