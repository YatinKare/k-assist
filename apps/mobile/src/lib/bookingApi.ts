import type { ImageSourcePropType } from 'react-native';
import type { Database } from '../types/database.types';
import {
  isConfiguredBankSettings,
  type BankSettingsLoadResult,
  type PlatformBankSettings,
} from './bankTransfer';
import { normalizeNationalityList } from './assistantApplicationValidation';
import {
  addDaysToDateKey,
  calculateCommissionSplit,
  DEFAULT_COMMISSION_RATE_BPS,
  DEFAULT_HORIZON_DAYS,
  kstDateKeyFromDate,
  type BusyInterval,
  type DateExclusionRow,
  type LegacyAvailabilitySlot,
  type WeeklyAvailabilityRow,
} from './bookingSchedule';
import { formatKrw, getKstDateKey, type PayoutStatus, type RefundStatus } from './format';
import { isValidOperatingRadiusKm, type OperatingRadiusKm } from './operatingArea';
import { getSupabaseClient, type BookingSession } from './supabase';

export type MeetingMode = Database['public']['Enums']['meeting_mode'];
export type BookingStatus = Database['public']['Enums']['booking_status'];
export type PaymentMethod = Database['public']['Enums']['payment_method'];
export type PaymentStatus = Database['public']['Enums']['payment_status'];
export type { PayoutStatus, RefundStatus } from './format';
export type { BankSettingsLoadResult, PlatformBankSettings } from './bankTransfer';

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
  nationalities: string[];
  languages: string[];
  city: string;
  area: string;
  tagline: string;
  bio: string;
  rate: string;
  hourlyRateKrw: number;
  image: ImageSourcePropType;
  avatarUrl: string | null;
  publicAreaLat: number | null;
  publicAreaLng: number | null;
  publicAreaLabel: string;
  operatingRadiusKm: OperatingRadiusKm;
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

export type AssistantAvailabilityData = {
  weeklyWindows: WeeklyAvailabilityRow[];
  exclusions: DateExclusionRow[];
  busyIntervals: BusyInterval[];
  legacySlots: LegacyAvailabilitySlot[];
};

export type BookingRecord = {
  id: string;
  seekerId: string;
  helperId: string;
  sessionUserId: string;
  referenceCode: string;
  status: BookingStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  scheduledStart: string;
  scheduledEnd: string;
  durationMinutes: number;
  hourlyRateKrw: number;
  commissionRateBps: number;
  commissionAmountKrw: number;
  assistantPayoutKrw: number;
  payoutStatus: PayoutStatus;
  payoutCompletedAt: string | null;
  refundStatus: RefundStatus;
  refundedAt: string | null;
  proposedStart: string | null;
  proposedEnd: string | null;
  proposedBy: 'assistant' | 'client' | null;
  proposalNote: string | null;
  completedAt: string | null;
  cancellationReason: string | null;
  paidAt: string | null;
  meetingMode: MeetingMode;
  meetingLocation: string | null;
  seekerNotes: string | null;
  quotedPriceKrw: number;
  currency: string;
  createdAt: string;
  seeker: {
    id: string;
    name: string;
  };
  helper: {
    id: string;
    slug: string;
    name: string;
    area: string;
    publicAreaLabel: string;
    color: string;
    image: ImageSourcePropType;
    avatarUrl: string | null;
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
  slotId?: string | null;
  startsAt: string;
  endsAt: string;
  durationMinutes?: number;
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

function getHelperImage(
  slug: string | null | undefined,
  avatarUrl?: string | null,
): ImageSourcePropType {
  const trimmedAvatar = avatarUrl?.trim() ?? '';
  if (/^https?:\/\//i.test(trimmedAvatar)) {
    return { uri: trimmedAvatar };
  }
  if (trimmedAvatar.startsWith('preset:')) {
    const presetKey = trimmedAvatar.slice('preset:'.length).trim().toLowerCase();
    if (HELPER_IMAGES[presetKey]) {
      return HELPER_IMAGES[presetKey];
    }
  }
  if (slug && HELPER_IMAGES[slug]) {
    return HELPER_IMAGES[slug];
  }
  return DEFAULT_HELPER_IMAGE;
}

function normalizePayoutStatus(value: string | null | undefined): PayoutStatus {
  switch (value) {
    case 'pending':
    case 'eligible':
    case 'completed':
    case 'not_applicable':
      return value;
    default:
      return 'pending';
  }
}

function normalizeRefundStatus(value: string | null | undefined): RefundStatus {
  switch (value) {
    case 'none':
    case 'requested':
    case 'refunded':
      return value;
    default:
      return 'none';
  }
}

function normalizeProposedBy(value: string | null | undefined): 'assistant' | 'client' | null {
  if (value === 'assistant' || value === 'client') {
    return value;
  }
  return null;
}

function isMissingSchemaError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === '42703' ||
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    error.code === 'PGRST204' ||
    error.code === 'PGRST205' ||
    /does not exist|Could not find the (table|function)|Could not find the .* column/i.test(
      error.message ?? '',
    )
  );
}

const BOOKING_SELECT = `
  id,
  seeker_id,
  helper_id,
  reference_code,
  status,
  payment_method,
  payment_status,
  scheduled_start,
  scheduled_end,
  duration_minutes,
  hourly_rate_krw,
  commission_rate_bps,
  commission_amount_krw,
  assistant_payout_krw,
  payout_status,
  payout_completed_at,
  refund_status,
  refunded_at,
  proposed_start,
  proposed_end,
  proposed_by,
  proposal_note,
  completed_at,
  cancellation_reason,
  paid_at,
  meeting_mode,
  meeting_location,
  seeker_notes,
  quoted_price_krw,
  currency,
  created_at,
  seeker:profiles!bookings_seeker_id_fkey (
    id,
    display_name
  ),
  helper:profiles!bookings_helper_id_fkey (
    id,
    slug,
    display_name,
    area,
    city,
    public_area_label,
    accent_color,
    avatar_url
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
  helper_id: string;
  reference_code: string;
  status: BookingStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  scheduled_start: string;
  scheduled_end: string;
  duration_minutes?: number | null;
  hourly_rate_krw?: number | null;
  commission_rate_bps?: number | null;
  commission_amount_krw?: number | null;
  assistant_payout_krw?: number | null;
  payout_status?: string | null;
  payout_completed_at?: string | null;
  refund_status?: string | null;
  refunded_at?: string | null;
  proposed_start?: string | null;
  proposed_end?: string | null;
  proposed_by?: string | null;
  proposal_note?: string | null;
  completed_at?: string | null;
  cancellation_reason?: string | null;
  paid_at?: string | null;
  meeting_mode: MeetingMode;
  meeting_location: string | null;
  seeker_notes: string | null;
  quoted_price_krw: number;
  currency: string;
  created_at: string;
  seeker: {
    id: string;
    display_name: string;
  } | null;
  helper: {
    id: string;
    slug: string | null;
    display_name: string;
    area: string | null;
    city?: string | null;
    public_area_label?: string | null;
    accent_color: string | null;
    avatar_url?: string | null;
  } | null;
  service: {
    id: string;
    slug: string;
    name: string;
    icon_name: string;
  } | null;
};

function computeFallbackDurationMinutes(startsAt: string, endsAt: string): number {
  const diffMs = Date.parse(endsAt) - Date.parse(startsAt);
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 60;
  return Math.max(30, Math.round(diffMs / (30 * 60_000)) * 30);
}

function mapBookingRecord(row: RawJoinedBooking, sessionUserId: string): BookingRecord {
  const helperSlug = row.helper?.slug ?? '';
  const durationMinutes =
    row.duration_minutes && row.duration_minutes >= 30
      ? row.duration_minutes
      : computeFallbackDurationMinutes(row.scheduled_start, row.scheduled_end);
  const hourlyRateKrw =
    row.hourly_rate_krw ??
    Math.round((row.quoted_price_krw * 60) / Math.max(durationMinutes, 30));
  const commissionRateBps = row.commission_rate_bps ?? DEFAULT_COMMISSION_RATE_BPS;
  const fallbackSplit = calculateCommissionSplit(row.quoted_price_krw, commissionRateBps);
  const commissionAmountKrw = row.commission_amount_krw ?? fallbackSplit.commissionAmountKrw;
  const assistantPayoutKrw =
    row.assistant_payout_krw ??
    Math.max(0, row.quoted_price_krw - commissionAmountKrw);
  const helperArea = row.helper?.area ?? row.helper?.city ?? 'Busan';
  const publicAreaLabel =
    row.helper?.public_area_label?.trim() ||
    [row.helper?.area?.trim(), row.helper?.city?.trim()].filter(Boolean).join(', ') ||
    helperArea;

  return {
    id: row.id,
    seekerId: row.seeker_id,
    helperId: row.helper_id,
    sessionUserId,
    referenceCode: row.reference_code,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    scheduledStart: row.scheduled_start,
    scheduledEnd: row.scheduled_end,
    durationMinutes,
    hourlyRateKrw,
    commissionRateBps,
    commissionAmountKrw,
    assistantPayoutKrw,
    payoutStatus: normalizePayoutStatus(row.payout_status),
    payoutCompletedAt: row.payout_completed_at ?? null,
    refundStatus: normalizeRefundStatus(row.refund_status),
    refundedAt: row.refunded_at ?? null,
    proposedStart: row.proposed_start ?? null,
    proposedEnd: row.proposed_end ?? null,
    proposedBy: normalizeProposedBy(row.proposed_by),
    proposalNote: row.proposal_note ?? null,
    completedAt: row.completed_at ?? null,
    cancellationReason: row.cancellation_reason ?? null,
    paidAt: row.paid_at ?? null,
    meetingMode: row.meeting_mode,
    meetingLocation: row.meeting_location,
    seekerNotes: row.seeker_notes,
    quotedPriceKrw: row.quoted_price_krw,
    currency: row.currency,
    createdAt: row.created_at,
    seeker: {
      id: row.seeker?.id ?? row.seeker_id,
      name: row.seeker?.display_name ?? 'Client',
    },
    helper: {
      id: row.helper?.id ?? row.helper_id,
      slug: helperSlug,
      name: row.helper?.display_name ?? 'Assistant',
      area: helperArea,
      publicAreaLabel,
      color: row.helper?.accent_color ?? '#E8DED1',
      image: getHelperImage(helperSlug, row.helper?.avatar_url),
      avatarUrl: row.helper?.avatar_url ?? null,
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

export async function fetchPlatformBankSettings(): Promise<BankSettingsLoadResult> {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('platform_settings')
      .select('bank_name, bank_account_holder, bank_account_number, bank_transfer_note, commission_rate_bps')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return { status: 'unavailable', reason: 'load_failed' };
    }
    if (!data) {
      return { status: 'unavailable', reason: 'not_configured' };
    }

    const candidate: PlatformBankSettings = {
      bankName: data.bank_name?.trim() ?? '',
      accountHolder: data.bank_account_holder?.trim() ?? '',
      accountNumber: data.bank_account_number?.trim() ?? '',
      note:
        data.bank_transfer_note?.trim() ||
        'Include your booking reference code as the transfer memo.',
      commissionRateBps:
        typeof data.commission_rate_bps === 'number'
          ? data.commission_rate_bps
          : DEFAULT_COMMISSION_RATE_BPS,
    };

    if (!isConfiguredBankSettings(candidate)) {
      return { status: 'unavailable', reason: 'not_configured' };
    }

    return { status: 'ready', settings: candidate };
  } catch {
    return { status: 'unavailable', reason: 'load_failed' };
  }
}

export async function fetchCatalog(): Promise<{
  services: ServiceItem[];
  helpers: HelperProfile[];
}> {
  const client = getSupabaseClient();

  const [servicesWithRatesRes, helpersWithAreaRes, offeringsRes] = await Promise.all([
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
        'id, slug, display_name, country, nationalities, languages, city, area, tagline, bio, hourly_rate_krw, accent_color, availability_summary, avatar_url, public_area_lat, public_area_lng, public_area_label, operating_radius_km',
      )
      .eq('role', 'helper')
      .eq('is_active', true)
      .eq('assistant_status', 'active')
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
    if (isMissingSchemaError(servicesWithRatesRes.error)) {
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

  let helperRows: Array<{
    id: string;
    slug: string | null;
    display_name: string;
    country: string | null;
    nationalities?: string[];
    languages: string[];
    city: string;
    area: string | null;
    tagline: string | null;
    bio: string | null;
    hourly_rate_krw: number | null;
    accent_color: string | null;
    availability_summary: string | null;
    avatar_url?: string | null;
    public_area_lat?: number | null;
    public_area_lng?: number | null;
    public_area_label?: string | null;
    operating_radius_km?: number | null;
  }> = [];

  if (helpersWithAreaRes.error) {
    if (isMissingSchemaError(helpersWithAreaRes.error)) {
      const retryWithoutNationalities = await client
        .from('profiles')
        .select(
          'id, slug, display_name, country, languages, city, area, tagline, bio, hourly_rate_krw, accent_color, availability_summary, avatar_url, public_area_lat, public_area_lng, public_area_label, operating_radius_km',
        )
        .eq('role', 'helper')
        .eq('is_active', true)
        .eq('assistant_status', 'active')
        .order('display_name', { ascending: true });
      if (!retryWithoutNationalities.error) {
        helperRows = retryWithoutNationalities.data ?? [];
      } else {
        const legacyHelpersRes = await client
          .from('profiles')
          .select(
            'id, slug, display_name, country, languages, city, area, tagline, bio, hourly_rate_krw, accent_color, availability_summary, avatar_url',
          )
          .eq('role', 'helper')
          .eq('is_active', true)
          .order('display_name', { ascending: true });
        if (legacyHelpersRes.error) {
          throw new Error(`Failed to load assistants: ${legacyHelpersRes.error.message}`);
        }
        helperRows = legacyHelpersRes.data ?? [];
      }
    } else {
      throw new Error(`Failed to load assistants: ${helpersWithAreaRes.error.message}`);
    }
  } else {
    helperRows = helpersWithAreaRes.data ?? [];
  }

  if (offeringsRes.error) {
    throw new Error(`Failed to load assistant offerings: ${offeringsRes.error.message}`);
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

  const helpers: HelperProfile[] = helperRows.map((row) => {
    const slug = row.slug ?? row.id;
    const offerings = (offeringsByHelperId.get(row.id) ?? []).sort((a, b) => {
      const aOrder = serviceById.get(a.serviceId)?.sortOrder ?? 999;
      const bOrder = serviceById.get(b.serviceId)?.sortOrder ?? 999;
      return aOrder - bOrder;
    });
    const hourlyRateKrw = row.hourly_rate_krw ?? offerings[0]?.priceKrw ?? 0;
    const areaText = row.area?.trim() || row.city;
    const publicAreaLabel =
      row.public_area_label?.trim() ||
      [row.area?.trim(), row.city?.trim()].filter(Boolean).join(', ') ||
      row.city ||
      'Busan';
    const operatingRadiusKm: OperatingRadiusKm = isValidOperatingRadiusKm(row.operating_radius_km)
      ? row.operating_radius_km
      : 10;

    const resolvedNationalities = normalizeNationalityList(row.nationalities, row.country);
    const countryLabel = resolvedNationalities.join(', ') || row.country || 'South Korea';

    return {
      id: row.id,
      slug,
      name: row.display_name,
      country: countryLabel,
      nationalities: resolvedNationalities.length > 0 ? resolvedNationalities : [countryLabel],
      languages: row.languages,
      city: row.city,
      area: areaText,
      tagline: row.tagline ?? '',
      bio: row.bio ?? '',
      rate: formatKrw(hourlyRateKrw),
      hourlyRateKrw,
      image: getHelperImage(row.slug, row.avatar_url),
      avatarUrl: row.avatar_url ?? null,
      publicAreaLat: typeof row.public_area_lat === 'number' ? row.public_area_lat : null,
      publicAreaLng: typeof row.public_area_lng === 'number' ? row.public_area_lng : null,
      publicAreaLabel,
      operatingRadiusKm,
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

export async function fetchAssistantAvailability(
  helperId: string,
  horizonDays = DEFAULT_HORIZON_DAYS,
): Promise<AssistantAvailabilityData> {
  const client = getSupabaseClient();
  const now = new Date();
  const todayKstKey = kstDateKeyFromDate(now);
  const horizonEndKey = addDaysToDateKey(todayKstKey, horizonDays);
  const fromIso = now.toISOString();
  const toIso = new Date(now.getTime() + (horizonDays + 2) * 24 * 60 * 60 * 1000).toISOString();

  const [weeklyRes, exclusionsRes, busyRes] = await Promise.all([
    client
      .from('assistant_weekly_availability')
      .select('day_of_week, start_minute, end_minute, is_active')
      .eq('helper_id', helperId),
    client
      .from('assistant_date_exclusions')
      .select('excluded_date, reason')
      .eq('helper_id', helperId)
      .gte('excluded_date', todayKstKey)
      .lte('excluded_date', horizonEndKey),
    client.rpc('get_assistant_busy_intervals', {
      p_helper_id: helperId,
      p_from: fromIso,
      p_to: toIso,
    }),
  ]);

  if (weeklyRes.error && !isMissingSchemaError(weeklyRes.error)) {
    throw new Error(`Failed to load availability schedule: ${weeklyRes.error.message}`);
  }
  if (exclusionsRes.error && !isMissingSchemaError(exclusionsRes.error)) {
    throw new Error(`Failed to load unavailable dates: ${exclusionsRes.error.message}`);
  }

  const weeklyWindows: WeeklyAvailabilityRow[] = (weeklyRes.data ?? []).filter(row => row.is_active).map((row) => ({
    dayOfWeek: row.day_of_week,
    startMinute: row.start_minute,
    endMinute: row.end_minute,
    isActive: row.is_active,
  }));

  const exclusions: DateExclusionRow[] = (exclusionsRes.data ?? []).map((row) => ({
    excludedDate: row.excluded_date,
    reason: row.reason,
  }));

  const busyIntervals: BusyInterval[] =
    busyRes.error || !Array.isArray(busyRes.data)
      ? []
      : busyRes.data.map((row) => ({
          startsAt: row.scheduled_start,
          endsAt: row.scheduled_end,
        }));

  let legacySlots: LegacyAvailabilitySlot[] = [];
  if (!weeklyRes.data?.length) {
    const slots = await fetchAvailableSlots(helperId);
    legacySlots = slots.map((slot) => ({
      id: slot.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
    }));
  }

  return {
    weeklyWindows,
    exclusions,
    busyIntervals,
    legacySlots,
  };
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
      availability_slot_id: input.slotId ?? null,
      scheduled_start: input.startsAt,
      scheduled_end: input.endsAt,
      ...(input.durationMinutes ? { duration_minutes: input.durationMinutes } : {}),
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
      /already booked|bookings_active_slot_unique|overlaps an existing booking/i.test(error.message)
    ) {
      throw new Error(
        'This time overlaps another booking. Please choose a different start time or shorter duration.',
      );
    }
    if (/30-minute increments|align to a 30-minute|minimum 30 minutes/i.test(error.message)) {
      throw new Error(
        'Bookings must start on a 30-minute increment and last at least 30 minutes.',
      );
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
    .eq('seeker_id', session.userId)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .order('created_at', { ascending: false });

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to load your bookings: ${error.message}`);
  }

  return ((data ?? []) as unknown as RawJoinedBooking[]).map((row) =>
    mapBookingRecord(row, session.userId),
  );
}

export async function cancelBooking(
  booking: BookingRecord,
  session: BookingSession,
  reason?: string,
): Promise<void> {
  if (booking.sessionUserId !== session.userId) {
    throw new Error('Your session changed. Open your bookings again to continue.');
  }
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const trimmedReason = reason?.trim();
  const { data, error } = await client
    .from('bookings')
    .update({
      status: 'cancelled',
      ...(trimmedReason ? { cancellation_reason: trimmedReason } : {}),
    })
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
  if (!data) {
    throw new Error('This booking is no longer available. Refresh your bookings and try again.');
  }
}

export async function acceptTimeProposal(
  booking: BookingRecord,
  session: BookingSession,
): Promise<BookingRecord> {
  if (booking.sessionUserId !== session.userId) {
    throw new Error('Your session changed. Open your bookings again to continue.');
  }
  if (booking.proposedBy !== 'assistant' || !booking.proposedStart || !booking.proposedEnd) {
    throw new Error('There is no active time proposal to accept on this booking.');
  }
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .update({
      scheduled_start: booking.proposedStart,
      scheduled_end: booking.proposedEnd,
      proposed_start: null,
      proposed_end: null,
      proposed_by: null,
      proposal_note: null,
      status: 'confirmed',
    })
    .eq('id', booking.id)
    .eq('seeker_id', booking.seekerId)
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    if (error.code === '23505' || /overlaps/i.test(error.message)) {
      throw new Error(
        'That proposed time is no longer available because another booking overlaps it.',
      );
    }
    throw new Error(`Failed to accept proposed time: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking is no longer available. Refresh your bookings and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

export async function declineTimeProposal(
  booking: BookingRecord,
  session: BookingSession,
): Promise<BookingRecord> {
  if (booking.sessionUserId !== session.userId) {
    throw new Error('Your session changed. Open your bookings again to continue.');
  }
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .update({
      proposed_start: null,
      proposed_end: null,
      proposed_by: null,
      proposal_note: null,
    })
    .eq('id', booking.id)
    .eq('seeker_id', booking.seekerId)
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to decline proposed time: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking is no longer available. Refresh your bookings and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

// ============================================================================
// Assistant Lifecycle APIs (shared with #49 Assistant Dashboard)
// ============================================================================

export async function fetchAssistantBookings(session: BookingSession): Promise<BookingRecord[]> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('helper_id', session.userId)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .order('created_at', { ascending: false });

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to load assistant bookings: ${error.message}`);
  }

  return ((data ?? []) as unknown as RawJoinedBooking[]).map((row) =>
    mapBookingRecord(row, session.userId),
  );
}

export async function acceptBooking(
  bookingId: string,
  session: BookingSession,
): Promise<BookingRecord> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .update({ status: 'confirmed' })
    .eq('id', bookingId)
    .eq('helper_id', session.userId)
    .eq('status', 'pending')
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to accept booking: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking could not be updated. Refresh your requests and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

export async function declineBooking(
  bookingId: string,
  session: BookingSession,
  reason?: string,
): Promise<BookingRecord> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const trimmedReason = reason?.trim();
  const { data, error } = await client
    .from('bookings')
    .update({
      status: 'declined',
      ...(trimmedReason ? { cancellation_reason: trimmedReason } : {}),
    })
    .eq('id', bookingId)
    .eq('helper_id', session.userId)
    .eq('status', 'pending')
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to decline booking: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking could not be updated. Refresh your requests and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

export async function cancelBookingAsAssistant(
  bookingId: string,
  session: BookingSession,
  reason?: string,
): Promise<BookingRecord> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const trimmedReason = reason?.trim();
  const { data, error } = await client
    .from('bookings')
    .update({
      status: 'cancelled',
      ...(trimmedReason ? { cancellation_reason: trimmedReason } : {}),
    })
    .eq('id', bookingId)
    .eq('helper_id', session.userId)
    .eq('status', 'confirmed')
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    throw new Error(`Failed to cancel booking: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking could not be updated. Refresh your bookings and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

export async function proposeAlternativeTime(
  bookingId: string,
  proposedStart: string,
  proposedEnd: string,
  note: string | null | undefined,
  session: BookingSession,
): Promise<BookingRecord> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .update({
      proposed_start: proposedStart,
      proposed_end: proposedEnd,
      proposed_by: 'assistant',
      proposal_note: note?.trim() ? note.trim() : null,
    })
    .eq('id', bookingId)
    .eq('helper_id', session.userId)
    .in('status', ['pending', 'confirmed'])
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    if (error.code === '23505' || /overlaps/i.test(error.message)) {
      throw new Error('That proposed time overlaps another active booking.');
    }
    if (/30-minute increments|minimum 30 minutes/i.test(error.message)) {
      throw new Error('Proposed times must use 30-minute increments (minimum 30 minutes).');
    }
    throw new Error(`Failed to propose alternative time: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking could not be updated. Refresh your bookings and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
}

export async function markBookingCompleted(
  bookingId: string,
  session: BookingSession,
): Promise<BookingRecord> {
  const client = getSupabaseClient();
  const authorization = await getBookingAuthorization(session);
  assertActiveSession(session);

  const { data, error } = await client
    .from('bookings')
    .update({ status: 'completed' })
    .eq('id', bookingId)
    .eq('helper_id', session.userId)
    .in('status', ['confirmed', 'in_progress'])
    .select(BOOKING_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  assertActiveSession(session);
  if (error) {
    if (/scheduled end time/i.test(error.message)) {
      throw new Error('A booking can only be marked completed after its scheduled end time.');
    }
    throw new Error(`Failed to mark booking completed: ${error.message}`);
  }
  if (!data) {
    throw new Error('This booking could not be updated. Refresh your bookings and try again.');
  }
  return mapBookingRecord(data as unknown as RawJoinedBooking, session.userId);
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
