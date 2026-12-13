import type { ImageSourcePropType } from 'react-native';
import type { Database } from '../types/database.types';
import { formatKrw, getKstDateKey } from './format';
import { getSupabaseClient, type BookingSession } from './supabase';

export type MeetingMode = Database['public']['Enums']['meeting_mode'];
export type BookingStatus = Database['public']['Enums']['booking_status'];
export type PaymentMethod = Database['public']['Enums']['payment_method'];
export type PaymentStatus = Database['public']['Enums']['payment_status'];

export type ServiceItem = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  defaultDurationMinutes: number;
  defaultHourlyRateKrw: number;
  minHourlyRateKrw: number;
  maxHourlyRateKrw: number;
  sortOrder: number;
};

export type HelperOffering = {
  id: string;
  helperId: string;
  serviceId: string;
  serviceSlug: string;
  serviceName: string;
  serviceIcon: string;
  serviceDescription: string;
  priceKrw: number;
  durationMinutes: number;
  meetingModes: MeetingMode[];
  notes: string | null;
};

export type HelperProfile = {
  id: string;
  slug: string;
  name: string;
  country: string;
  languages: string[];
  city: string;
  area: string;
  tagline: string;
  bio: string;
  rate: string;
  hourlyRateKrw: number;
  image: ImageSourcePropType;
  color: string;
  availability: string;
  services: string[];
  offerings: HelperOffering[];
};

export type AvailabilitySlot = {
  id: string;
  helperId: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  dateKey: string;
};

export type BookingRecord = {
  id: string;
  seekerId: string;
  sessionUserId: string;
  referenceCode: string;
  status: BookingStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  scheduledStart: string;
  scheduledEnd: string;
  meetingMode: MeetingMode;
  meetingLocation: string | null;
  seekerNotes: string | null;
  quotedPriceKrw: number;
  currency: string;
  createdAt: string;
  helper: {
    id: string;
    slug: string;
    name: string;
    area: string;
    color: string;
    image: ImageSourcePropType;
  };
  service: {
    id: string;
    slug: string;
    name: string;
    icon: string;
  };
};

export type CreateBookingInput = {
  helperId: string;
  serviceId: string;
  helperServiceId: string;
  slotId: string;
  startsAt: string;
  endsAt: string;
  priceKrw: number;
  meetingMode: MeetingMode;
  meetingLocation?: string;
  seekerNotes?: string;
};

const DEFAULT_HELPER_IMAGE: ImageSourcePropType = require('../../assets/ananya.jpg');

const HELPER_IMAGES: Record<string, ImageSourcePropType> = {
  ananya: require('../../assets/ananya.jpg'),
  daniel: require('../../assets/daniel.jpg'),
  sarah: require('../../assets/sarah.jpg'),
};

function getHelperImage(slug: string | null | undefined): ImageSourcePropType {
  if (!slug) {
    return DEFAULT_HELPER_IMAGE;
  }
  return HELPER_IMAGES[slug] ?? DEFAULT_HELPER_IMAGE;
}

const BOOKING_SELECT = `
  id,
  seeker_id,
  reference_code,
  status,
  payment_method,
  payment_status,
  scheduled_start,
  scheduled_end,
  meeting_mode,
  meeting_location,
  seeker_notes,
  quoted_price_krw,
  currency,
  created_at,
  helper:profiles!bookings_helper_id_fkey (
    id,
    slug,
    display_name,
    area,
    accent_color
  ),
  service:services!bookings_service_id_fkey (
    id,
    slug,
    name,
    icon_name
  )
`;

type RawJoinedBooking = {
  id: string;
  seeker_id: string;
  reference_code: string;
  status: BookingStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  scheduled_start: string;
  scheduled_end: string;
  meeting_mode: MeetingMode;
  meeting_location: string | null;
  seeker_notes: string | null;
  quoted_price_krw: number;
  currency: string;
  created_at: string;
  helper: {
    id: string;
    slug: string | null;
    display_name: string;
    area: string | null;
    accent_color: string | null;
  } | null;
  service: {
    id: string;
    slug: string;
    name: string;
    icon_name: string;
  } | null;
};

function mapBookingRecord(row: RawJoinedBooking, sessionUserId: string): BookingRecord {
  const helperSlug = row.helper?.slug ?? '';
  return {
    id: row.id,
    seekerId: row.seeker_id,
    sessionUserId,
    referenceCode: row.reference_code,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    scheduledStart: row.scheduled_start,
    scheduledEnd: row.scheduled_end,
    meetingMode: row.meeting_mode,
    meetingLocation: row.meeting_location,
    seekerNotes: row.seeker_notes,
    quotedPriceKrw: row.quoted_price_krw,
    currency: row.currency,
    createdAt: row.created_at,
    helper: {
      id: row.helper?.id ?? '',
      slug: helperSlug,
      name: row.helper?.display_name ?? 'Helper',
      area: row.helper?.area ?? 'Busan',
      color: row.helper?.accent_color ?? '#E8DED1',
      image: getHelperImage(helperSlug),
    },
    service: {
      id: row.service?.id ?? '',
      slug: row.service?.slug ?? '',
      name: row.service?.name ?? 'Service',
      icon: row.service?.icon_name ?? 'Landmark',
    },
  };
}

const FALLBACK_SERVICE_RATES: Record<
  string,
  { defaultRate: number; minRate: number; maxRate: number }
> = {
  bank: { defaultRate: 22000, minRate: 18000, maxRate: 32000 },
  phone: { defaultRate: 18000, minRate: 15000, maxRate: 28000 },
  forms: { defaultRate: 24000, minRate: 18000, maxRate: 35000 },
  housing: { defaultRate: 25000, minRate: 20000, maxRate: 35000 },
  university: { defaultRate: 18000, minRate: 15000, maxRate: 28000 },
  shopping: { defaultRate: 18000, minRate: 15000, maxRate: 28000 },
};

export async function fetchCatalog(): Promise<{
  services: ServiceItem[];
  helpers: HelperProfile[];
}> {
  const client = getSupabaseClient();

  const [servicesWithRatesRes, helpersRes, offeringsRes] = await Promise.all([
    client
      .from('services')
      .select(
        'id, slug, name, category, description, icon_name, default_duration_minutes, default_hourly_rate_krw, min_hourly_rate_krw, max_hourly_rate_krw, sort_order',
      )
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    client
      .from('profiles')
      .select(
        'id, slug, display_name, country, languages, city, area, tagline, bio, hourly_rate_krw, accent_color, availability_summary',
      )
      .eq('role', 'helper')
      .eq('is_active', true)
      .order('display_name', { ascending: true }),
    client
      .from('helper_services')
      .select('id, helper_id, service_id, price_krw, duration_minutes, meeting_modes, notes')
      .eq('is_active', true),
  ]);

  let serviceRows: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    description: string;
    icon_name: string;
    default_duration_minutes: number;
    default_hourly_rate_krw?: number;
    min_hourly_rate_krw?: number;
    max_hourly_rate_krw?: number;
    sort_order: number;
  }> = [];

  if (servicesWithRatesRes.error) {
    const isMissingRateColumns =
      servicesWithRatesRes.error.code === '42703' ||
      servicesWithRatesRes.error.code === 'PGRST204' ||
      /hourly_rate_krw/i.test(servicesWithRatesRes.error.message);

    if (isMissingRateColumns) {
      const legacyServicesRes = await client
        .from('services')
        .select('id, slug, name, category, description, icon_name, default_duration_minutes, sort_order')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (legacyServicesRes.error) {
        throw new Error(`Failed to load services: ${legacyServicesRes.error.message}`);
      }
      serviceRows = legacyServicesRes.data ?? [];
    } else {
      throw new Error(`Failed to load services: ${servicesWithRatesRes.error.message}`);
    }
  } else {
    serviceRows = servicesWithRatesRes.data ?? [];
  }

  if (helpersRes.error) {
    throw new Error(`Failed to load helpers: ${helpersRes.error.message}`);
  }
  if (offeringsRes.error) {
    throw new Error(`Failed to load helper offerings: ${offeringsRes.error.message}`);
  }

  const services: ServiceItem[] = serviceRows.map((row) => {
    const fallback = FALLBACK_SERVICE_RATES[row.slug] ?? {
      defaultRate: 20000,
      minRate: 15000,
      maxRate: 35000,
    };
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      description: row.description,
      icon: row.icon_name,
      defaultDurationMinutes: row.default_duration_minutes,
      defaultHourlyRateKrw: row.default_hourly_rate_krw ?? fallback.defaultRate,
      minHourlyRateKrw: row.min_hourly_rate_krw ?? fallback.minRate,
      maxHourlyRateKrw: row.max_hourly_rate_krw ?? fallback.maxRate,
      sortOrder: row.sort_order,
    };
  });

  const serviceById = new Map<string, ServiceItem>(services.map((service) => [service.id, service]));

  const offeringsByHelperId = new Map<string, HelperOffering[]>();
  for (const row of offeringsRes.data ?? []) {
    const service = serviceById.get(row.service_id);
    if (!service) {
      continue;
    }
    const list = offeringsByHelperId.get(row.helper_id) ?? [];
    list.push({
      id: row.id,
      helperId: row.helper_id,
      serviceId: row.service_id,
      serviceSlug: service.slug,
      serviceName: service.name,
      serviceIcon: service.icon,
      serviceDescription: service.description,
      priceKrw: row.price_krw,
      durationMinutes: row.duration_minutes,
      meetingModes: row.meeting_modes,
      notes: row.notes,
    });
    offeringsByHelperId.set(row.helper_id, list);
  }

  const helpers: HelperProfile[] = (helpersRes.data ?? []).map((row) => {
    const slug = row.slug ?? row.id;
    const offerings = (offeringsByHelperId.get(row.id) ?? []).sort((a, b) => {
      const aOrder = serviceById.get(a.serviceId)?.sortOrder ?? 999;
      const bOrder = serviceById.get(b.serviceId)?.sortOrder ?? 999;
      return aOrder - bOrder;
    });
    const hourlyRateKrw = row.hourly_rate_krw ?? offerings[0]?.priceKrw ?? 0;

    return {
      id: row.id,
      slug,
      name: row.display_name,
      country: row.country ?? 'Korea',
      languages: row.languages,
      city: row.city,
      area: row.area ?? row.city,
      tagline: row.tagline ?? '',
      bio: row.bio ?? '',
      rate: formatKrw(hourlyRateKrw),
      hourlyRateKrw,
      image: getHelperImage(row.slug),
      color: row.accent_color ?? '#E8DED1',
      availability: row.availability_summary ?? 'Available this week',
      services: offerings.map((offering) => offering.serviceName),
      offerings,
    };
  });

  return { services, helpers };
}

export async function fetchAvailableSlots(helperId: string): Promise<AvailabilitySlot[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('helper_availability_slots')
    .select('id, helper_id, starts_at, ends_at, timezone')
    .eq('helper_id', helperId)
    .eq('is_booked', false)
    .gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to load available slots: ${error.message}`);
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    helperId: row.helper_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    timezone: row.timezone,
    dateKey: getKstDateKey(row.starts_at),
  }));
}

function assertActiveSession(session: BookingSession) {
  if (session.signal.aborted) {
    throw new Error('Your session changed. Open your bookings again to continue.');
  }
}

async function getBookingAuthorization(session: BookingSession): Promise<string> {
  assertActiveSession(session);
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;
  assertActiveSession(session);

  if (data.session?.user.id !== session.userId || !!data.session.user.is_anonymous !== session.isAnonymous) {
    throw new Error('Your session changed. Open your bookings again to continue.');
  }
  // Bind the request to this identity even if the shared client switches sessions before dispatch.
  return `Bearer ${data.session.access_token}`;
}

export async function createBooking(
  input: CreateBookingInput,
  session: BookingSession,
): Promise<BookingRecord> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .insert({
      seeker_id: session.userId,
      helper_id: input.helperId,
      service_id: input.serviceId,
      helper_service_id: input.helperServiceId,
      availability_slot_id: input.slotId,
      scheduled_start: input.startsAt,
      scheduled_end: input.endsAt,
      quoted_price_krw: input.priceKrw,
      meeting_mode: input.meetingMode,
      meeting_location: input.meetingLocation?.trim() ? input.meetingLocation.trim() : null,
      seeker_notes: input.seekerNotes?.trim() ? input.seekerNotes.trim() : null,
      payment_method: 'bank_transfer',
    })
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .single();

  assertActiveSession(session);
  if (error) {
    if (
      error.code === '23505' ||
      /already booked|bookings_active_slot_unique/i.test(error.message)
    ) {
      throw new Error('This time slot was just booked by someone else. Please pick another time.');
    }
    throw new Error(`Failed to create booking: ${error.message}`);
  }

  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

export async function fetchMyBookings(session: BookingSession): Promise<BookingRecord[]> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .order('created_at', { ascending: false });

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to load your bookings: ${error.message}`);
  }

  return ((data ?? []) as unknown as RawJoinedBooking[]).map(row => mapBookingRecord(row, session.userId));
}

export async function cancelBooking(booking: BookingRecord, session: BookingSession): Promise<void> {
  if (booking.sessionUserId !== session.userId) {
    throw new Error('Your session changed. Open your bookings again to continue.');
  }
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', booking.id)
    .eq('seeker_id', booking.seekerId)
    .select('id')
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to cancel booking: ${error.message}`);
  }
  if (!data) throw new Error('This booking is no longer available. Refresh your bookings and try again.');
}

export type EmailConfirmationResult =
  | { status: 'sent'; email: string; messageId?: string }
  | { status: 'skipped'; reason: 'guest' | 'provider_not_configured' | 'unavailable'; email?: string }
  | { status: 'failed'; email?: string };

export async function sendBookingConfirmationEmail(
  bookingId: string,
  session: BookingSession,
): Promise<EmailConfirmationResult> {
  const sessionEmail = session.email?.trim() ?? '';
  if (session.isAnonymous || !sessionEmail) {
    return { status: 'skipped', reason: 'guest' };
  }

  try {
    const client = getSupabaseClient();
    const authorization = await getBookingAuthorization(session);
    assertActiveSession(session);

    const { data, error } = await client.functions.invoke('send-booking-confirmation', {
      body: { bookingId },
      headers: { Authorization: authorization },
    });

    assertActiveSession(session);
    if (error) {
      return { status: 'skipped', reason: 'unavailable', email: sessionEmail };
    }

    const payload = (typeof data === 'string' ? JSON.parse(data) : data) as {
      status?: string;
      email?: string;
      messageId?: string;
      reason?: string;
    } | null;

    if (payload?.status === 'sent') {
      return {
        status: 'sent',
        email: payload.email || sessionEmail,
        ...(payload.messageId ? { messageId: payload.messageId } : {}),
      };
    }

    if (payload?.status === 'skipped') {
      if (payload.reason === 'provider_not_configured') {
        return {
          status: 'skipped',
          reason: 'provider_not_configured',
          email: payload.email || sessionEmail,
        };
      }
      return {
        status: 'skipped',
        reason: 'unavailable',
        email: payload.email || sessionEmail,
      };
    }

    if (payload?.status === 'failed') {
      return {
        status: 'failed',
        email: payload.email || sessionEmail,
      };
    }

    return { status: 'skipped', reason: 'unavailable', email: sessionEmail };
  } catch {
    return { status: 'skipped', reason: 'unavailable', email: sessionEmail };
  }
}
