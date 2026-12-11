import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  DEFAULT_FROM_EMAIL,
  handleSendBookingConfirmation,
} from './handler.ts';
import type {
  BookingConfirmationEmailData,
  MeetingMode,
} from './template.ts';

const BOOKING_SELECT = `
  id,
  reference_code,
  scheduled_start,
  scheduled_end,
  meeting_mode,
  meeting_location,
  seeker_notes,
  quoted_price_krw,
  helper:profiles!bookings_helper_id_fkey (
    display_name,
    area
  ),
  service:services!bookings_service_id_fkey (
    name
  )
`;

type JoinedHelper = {
  display_name: string | null;
  area: string | null;
};

type JoinedService = {
  name: string | null;
};

type RawBookingRow = {
  id: string;
  reference_code: string;
  scheduled_start: string;
  scheduled_end: string;
  meeting_mode: MeetingMode;
  meeting_location: string | null;
  seeker_notes: string | null;
  quoted_price_krw: number;
  helper: JoinedHelper | JoinedHelper[] | null;
  service: JoinedService | JoinedService[] | null;
};

function createUserSupabaseClient(authorization: string) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: authorization,
      },
    },
  });
}

function pickOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

Deno.serve((request: Request) => {
  const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('BOOKING_EMAIL_FROM') ?? DEFAULT_FROM_EMAIL;

  return handleSendBookingConfirmation(request, {
    resendApiKey,
    fromEmail,
    async getUser(authorization: string) {
      const token = authorization.replace(/^Bearer\s+/i, '').trim();
      const client = createUserSupabaseClient(authorization);
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) {
        return { user: null, error: error?.message ?? 'Unauthorized' };
      }
      return {
        user: {
          id: data.user.id,
          email: data.user.email ?? null,
          isAnonymous: Boolean(data.user.is_anonymous),
        },
        error: null,
      };
    },
    async getBooking(bookingId: string, authorization: string): Promise<BookingConfirmationEmailData | null> {
      const client = createUserSupabaseClient(authorization);
      const { data, error } = await client
        .from('bookings')
        .select(BOOKING_SELECT)
        .eq('id', bookingId)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      const row = data as unknown as RawBookingRow;
      const helper = pickOne(row.helper);
      const service = pickOne(row.service);

      return {
        referenceCode: row.reference_code,
        serviceName: service?.name ?? 'Service',
        helperName: helper?.display_name ?? 'Helper',
        helperArea: helper?.area ?? 'Busan',
        scheduledStart: row.scheduled_start,
        scheduledEnd: row.scheduled_end,
        meetingMode: row.meeting_mode,
        meetingLocation: row.meeting_location,
        seekerNotes: row.seeker_notes,
        quotedPriceKrw: row.quoted_price_krw,
      };
    },
  });
});
