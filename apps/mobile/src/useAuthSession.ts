import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient, supabase, type BookingSession } from './lib/supabase';

export type EmailAuthMode = 'sign-in' | 'sign-up';
export type PendingAuthAction = EmailAuthMode | 'verify-email' | 'resend-email' | 'sign-out' | 'guest' | null;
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
    const keepsSession = pending === null || pending === 'guest' || pending === 'resend-email';
    const user = keepsSession ? session?.user : undefined;
    const userEmail = user ? (user.is_anonymous ? null : (user.email ?? null)) : null;
    let bookingSession = current.current.bookingSession;

    if (bookingSession && (
      bookingSession.userId !== user?.id ||
      bookingSession.isAnonymous !== !!user?.is_anonymous ||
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
        isAnonymous: !!user.is_anonymous,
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

  const startBookingSession = useCallback(async (): Promise<BookingSession> => {
    const { bookingSession, pending, session } = current.current;
    if (bookingSession) return bookingSession;
    if (pending) throw new Error('Wait for the current sign-in request to finish.');

    const { auth } = getSupabaseClient();
    publish(session, 'guest');
    try {
      // The reservation screen can open before the saved session has loaded.
      const saved = await auth.getSession();
      if (saved.error) throw saved.error;
      if (current.current.session === undefined && saved.data.session) {
        publish(saved.data.session, 'guest');
      }
      if (!current.current.bookingSession) {
        const guest = await auth.signInAnonymously();
        if (guest.error) throw guest.error;
      }

      const active = current.current.bookingSession;
      if (!active) throw new Error('Could not start a guest session. Please try again.');
      return active;
    } finally {
      publish(current.current.session, null);
    }
  }, [publish]);

  const authenticate = useCallback(async (
    action: EmailAuthMode,
    email: string,
    password: string,
  ): Promise<boolean> => {
    const { pending, session } = current.current;
    if (pending || session === undefined) throw new Error('Please wait and try again.');

    const { auth } = getSupabaseClient();
    publish(session, action);
    try {
      const credentials = { email, password };
      const { data, error } = action === 'sign-in'
        ? await auth.signInWithPassword(credentials)
        : await auth.signUp(credentials);
      if (error?.code === 'email_not_confirmed' && action === 'sign-in') return false;
      if (error) throw error;
      return data.session !== null;
    } finally {
      publish(current.current.session, null);
    }
  }, [publish]);

  const confirmEmail = useCallback(async (email: string, code: string) => {
    const { pending, session } = current.current;
    if (pending || session === undefined) throw new Error('Please wait and try again.');

    const { auth } = getSupabaseClient();
    publish(session, 'verify-email');
    try {
      const { data, error } = await auth.verifyOtp({ email, token: code, type: 'email' });
      if (error?.code === 'otp_expired') {
        throw new Error('This code is incorrect or has expired. Check it or request a new one.');
      }
      if (error) throw error;
      return data.session !== null;
    } finally {
      publish(current.current.session, null);
    }
  }, [publish]);

  const resendConfirmation = useCallback(async (email: string) => {
    const { pending, session } = current.current;
    if (pending || session === undefined) throw new Error('Please wait and try again.');

    const { auth } = getSupabaseClient();
    publish(session, 'resend-email');
    try {
      const { error } = await auth.resend({ type: 'signup', email });
      if (error) throw error;
    } finally {
      publish(current.current.session, null);
    }
  }, [publish]);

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

  return { ...state, authenticate, confirmEmail, resendConfirmation, signOut, startBookingSession };
}
