import { useCallback, useEffect, useRef, useState } from 'react';
import {
  acceptTimeProposal,
  cancelBooking,
  declineTimeProposal,
  fetchMyBookings,
  type BookingRecord,
} from './lib/bookingApi';
import type { BookingSession } from './lib/supabase';

type BookingCache = {
  session: BookingSession;
  bookings: BookingRecord[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  highlightBookingId: string | null;
};

const EMPTY_CACHE: Omit<BookingCache, 'session'> = {
  bookings: [],
  loading: false,
  refreshing: false,
  error: null,
  highlightBookingId: null,
};

export function useBookings(session: BookingSession | null) {
  const [cache, setCache] = useState<BookingCache | null>(null);
  const requestSequence = useRef(0);

  const loadBookings = useCallback(async (refreshing = false) => {
    if (!session || session.signal.aborted) return;

    const requestId = ++requestSequence.current;
    const update = (result: Partial<BookingCache>) => {
      setCache((previous) => ({
        ...EMPTY_CACHE,
        session,
        ...(previous?.session === session ? previous : null),
        ...result,
      }));
    };

    update({ loading: !refreshing, refreshing, error: null });
    let result: Partial<BookingCache>;
    try {
      result = { bookings: await fetchMyBookings(session) };
    } catch (error) {
      result = {
        error: error instanceof Error ? error.message : 'Unable to load your bookings right now.',
      };
    }

    if (requestSequence.current === requestId && !session.signal.aborted) {
      update({ ...result, loading: false, refreshing: false });
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      void loadBookings();
    } else {
      setCache(null);
    }
  }, [loadBookings, session]);

  const addBooking = useCallback((booking: BookingRecord) => {
    if (!session || session.signal.aborted || booking.sessionUserId !== session.userId) return;

    setCache((previous) => ({
      ...EMPTY_CACHE,
      session,
      bookings: [
        booking,
        ...(previous?.session === session
          ? previous.bookings.filter((item) => item.id !== booking.id)
          : []),
      ],
      highlightBookingId: booking.id,
    }));
    void loadBookings();
  }, [loadBookings, session]);

  const cancel = useCallback(async (booking: BookingRecord, reason?: string) => {
    if (!session || session.signal.aborted) return;

    try {
      await cancelBooking(booking, session, reason);
      await loadBookings();
    } catch (error) {
      if (!session.signal.aborted) throw error;
    }
  }, [loadBookings, session]);

  const acceptProposal = useCallback(async (booking: BookingRecord) => {
    if (!session || session.signal.aborted) return;

    try {
      await acceptTimeProposal(booking, session);
      await loadBookings();
    } catch (error) {
      if (!session.signal.aborted) throw error;
    }
  }, [loadBookings, session]);

  const declineProposal = useCallback(async (booking: BookingRecord) => {
    if (!session || session.signal.aborted) return;

    try {
      await declineTimeProposal(booking, session);
      await loadBookings();
    } catch (error) {
      if (!session.signal.aborted) throw error;
    }
  }, [loadBookings, session]);

  return {
    cache: session && cache?.session === session && !session.signal.aborted ? cache : null,
    loadBookings,
    addBooking,
    cancel,
    acceptProposal,
    declineProposal,
  };
}
