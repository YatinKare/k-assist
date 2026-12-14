const VALID_OPERATING_RADII = [5, 10, 20, 30, 50] as const;
export type OperatingRadiusKm = (typeof VALID_OPERATING_RADII)[number];

function isValidOperatingRadiusKm(value: unknown): value is OperatingRadiusKm {
  return typeof value === 'number' && (VALID_OPERATING_RADII as readonly number[]).includes(value);
}

export type AssistantStatus =
  | 'none'
  | 'draft'
  | 'submitted'
  | 'processing'
  | 'changes_requested'
  | 'approved_setup_required'
  | 'active'
  | 'suspended'
  | 'rejected';

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'processing'
  | 'changes_requested'
  | 'approved'
  | 'rejected';

export type PreferredContactMethod =
  | 'kakaotalk'
  | 'phone_sms'
  | 'whatsapp'
  | 'telegram'
  | 'email';

export type ApplicationMeetingMode = 'in_person' | 'video' | 'chat';

export type SelectedServiceDraft = {
  service_id: string;
  meeting_modes: ApplicationMeetingMode[];
  notes: string;
  qualifications: string;
  assigned_hourly_rate_krw?: number | null;
};

export type WeeklyAvailabilityWindow = {
  day_of_week: number; // 0 = Sun ... 6 = Sat
  start_minute: number; // 0..1410, multiples of 30
  end_minute: number; // 30..1440, multiples of 30
};

export type DateExclusionDraft = {
  excluded_date: string; // YYYY-MM-DD
  reason?: string;
};

export type AssistantApplicationDraft = {
  status: ApplicationStatus;
  current_step: number;
  consent_accepted: boolean;
  consent_accepted_at: string | null;
  full_name: string;
  avatar_url: string;
  nationality: string;
  nationalities: string[];
  contact_email: string;
  languages: string[];
  bio: string;
  private_korean_address: string;
  base_lat: number | null;
  base_lng: number | null;
  public_area_lat: number | null;
  public_area_lng: number | null;
  public_area_label: string;
  operating_radius_km: OperatingRadiusKm;
  preferred_contact_method: PreferredContactMethod;
  preferred_contact_handle: string;
  selected_services: SelectedServiceDraft[];
  weekly_availability: WeeklyAvailabilityWindow[];
  date_exclusions: DateExclusionDraft[];
  payout_bank_name: string;
  payout_account_holder: string;
  payout_account_number: string;
  reviewer_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  updated_at?: string | null;
};

export const MAX_BIO_WORDS = 200;

export const CONTACT_METHOD_OPTIONS: readonly {
  id: PreferredContactMethod;
  label: string;
  placeholder: string;
}[] = [
  { id: 'kakaotalk', label: 'KakaoTalk ID', placeholder: 'e.g. kassist_minji' },
  { id: 'phone_sms', label: 'Phone / SMS', placeholder: 'e.g. 010-1234-5678' },
  { id: 'whatsapp', label: 'WhatsApp', placeholder: 'e.g. +82 10-1234-5678' },
  { id: 'telegram', label: 'Telegram', placeholder: 'e.g. @minji_busan' },
] as const;

export const KOREAN_BANK_PRESETS = [
  'KB Kookmin Bank',
  'Shinhan Bank',
  'Hana Bank',
  'Woori Bank',
  'NH NongHyup Bank',
  'KakaoBank',
  'Toss Bank',
  'IBK Industrial Bank',
] as const;

export const WEEKDAY_OPTIONS: readonly {
  dayOfWeek: number;
  short: string;
  label: string;
}[] = [
  { dayOfWeek: 1, short: 'Mon', label: 'Monday' },
  { dayOfWeek: 2, short: 'Tue', label: 'Tuesday' },
  { dayOfWeek: 3, short: 'Wed', label: 'Wednesday' },
  { dayOfWeek: 4, short: 'Thu', label: 'Thursday' },
  { dayOfWeek: 5, short: 'Fri', label: 'Friday' },
  { dayOfWeek: 6, short: 'Sat', label: 'Saturday' },
  { dayOfWeek: 0, short: 'Sun', label: 'Sunday' },
] as const;

export const DEFAULT_WEEKLY_AVAILABILITY: WeeklyAvailabilityWindow[] = [
  { day_of_week: 1, start_minute: 540, end_minute: 1080 },
  { day_of_week: 2, start_minute: 540, end_minute: 1080 },
  { day_of_week: 3, start_minute: 540, end_minute: 1080 },
  { day_of_week: 4, start_minute: 540, end_minute: 1080 },
  { day_of_week: 5, start_minute: 540, end_minute: 1080 },
];

export const PRIVATE_AVATAR_PREFIX = 'private-avatar:';
const PRIVATE_AVATAR_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/headshot-[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|heic|heif)$/i;

export function isPrivateAvatarRef(value: string | null | undefined): boolean {
  const trimmed = value?.trim() ?? '';
  if (!trimmed.startsWith(PRIVATE_AVATAR_PREFIX)) return false;
  const path = trimmed.slice(PRIVATE_AVATAR_PREFIX.length);
  return PRIVATE_AVATAR_PATH_RE.test(path);
}

export function extractPrivateAvatarPath(value: string | null | undefined): string | null {
  if (!isPrivateAvatarRef(value)) return null;
  return value!.trim().slice(PRIVATE_AVATAR_PREFIX.length);
}

export function isValidUploadedAvatarUrl(url: string | null | undefined): boolean {
  const trimmed = url?.trim() ?? '';
  if (trimmed.startsWith('preset:')) return false;
  return isPrivateAvatarRef(trimmed) || /^https?:\/\/.+/i.test(trimmed);
}

export function normalizeNationalityList(
  nationalities?: string[] | null,
  legacySingle?: string | null,
): string[] {
  const fromArray = Array.isArray(nationalities)
    ? nationalities
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
    : [];
  if (fromArray.length > 0) {
    return [...new Set(fromArray)];
  }
  const single = legacySingle?.trim() ?? '';
  if (!single) return [];
  return [
    ...new Set(
      single
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function countBioWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function clampStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  return Math.max(0, Math.min(3, Math.trunc(step)));
}

export function snapMinutesTo30(totalMinutes: number, min = 0, max = 1440): number {
  const rounded = Math.round(totalMinutes / 30) * 30;
  return Math.max(min, Math.min(max, rounded));
}

export function minutesToTimeLabel(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${pad(hours)}:${pad(mins)}`;
}

export function minutesToPickerDate(totalMinutes: number): Date {
  const safe = Math.max(0, Math.min(1410, snapMinutesTo30(totalMinutes, 0, 1410)));
  const date = new Date(2026, 0, 1, Math.floor(safe / 60), safe % 60, 0, 0);
  return date;
}

export function pickerDateToMinutes(date: Date, isEndTime = false): number {
  const raw = date.getHours() * 60 + date.getMinutes();
  if (isEndTime && raw === 0) {
    return 1440;
  }
  return snapMinutesTo30(raw, isEndTime ? 30 : 0, isEndTime ? 1440 : 1410);
}

export function isValidIsoDateString(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function createEmptyApplicationDraft(prefill?: {
  fullName?: string | null;
  email?: string | null;
  nationality?: string | null;
  nationalities?: string[];
  languages?: string[];
}): AssistantApplicationDraft {
  const normalizedNationalities = normalizeNationalityList(
    prefill?.nationalities,
    prefill?.nationality,
  );
  return {
    status: 'draft',
    current_step: 0,
    consent_accepted: false,
    consent_accepted_at: null,
    full_name: prefill?.fullName?.trim() ?? '',
    avatar_url: '',
    nationality: normalizedNationalities.join(', '),
    nationalities: normalizedNationalities,
    contact_email: prefill?.email?.trim() ?? '',
    languages: prefill?.languages && prefill.languages.length > 0 ? [...prefill.languages] : ['English'],
    bio: '',
    private_korean_address: '',
    base_lat: null,
    base_lng: null,
    public_area_lat: null,
    public_area_lng: null,
    public_area_label: '',
    operating_radius_km: 10,
    preferred_contact_method: 'kakaotalk',
    preferred_contact_handle: '',
    selected_services: [],
    weekly_availability: DEFAULT_WEEKLY_AVAILABILITY.map((item) => ({ ...item })),
    date_exclusions: [],
    payout_bank_name: '',
    payout_account_holder: prefill?.fullName?.trim() ?? '',
    payout_account_number: '',
    reviewer_note: null,
    submitted_at: null,
    reviewed_at: null,
    updated_at: null,
  };
}

export function validateApplicationStep(
  step: number,
  draft: AssistantApplicationDraft,
): string | null {
  if (step === 0) {
    if (!draft.consent_accepted) {
      return 'Please accept the review and payout terms, Privacy Policy, and Terms of Service to continue.';
    }
    return null;
  }

  if (step === 1) {
    if (!draft.full_name.trim()) {
      return 'Enter your full name.';
    }
    const email = draft.contact_email.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Enter a valid email address.';
    }
    if (!isValidUploadedAvatarUrl(draft.avatar_url)) {
      return 'Upload a real headshot photo before continuing.';
    }
    const selectedNationalities = normalizeNationalityList(draft.nationalities, draft.nationality);
    if (selectedNationalities.length === 0) {
      return 'Select at least one nationality.';
    }
    if (draft.languages.length === 0) {
      return 'Select at least one language you speak natively or fluently.';
    }
    const words = countBioWords(draft.bio);
    if (words === 0) {
      return 'Write a short personal bio introducing yourself to clients.';
    }
    if (words > MAX_BIO_WORDS) {
      return `Keep your personal bio within ${MAX_BIO_WORDS} words (currently ${words}).`;
    }
    if (!draft.private_korean_address.trim() || draft.base_lat === null || draft.base_lng === null) {
      return 'Search and select your private Korean address so we can generate an approximate public zone.';
    }
    if (!draft.preferred_contact_handle.trim()) {
      return 'Enter your preferred contact handle so our team can reach you.';
    }
    return null;
  }

  if (step === 2) {
    if (draft.selected_services.length === 0) {
      return 'Select at least one service you would like to offer.';
    }
    for (const svc of draft.selected_services) {
      if (!svc.meeting_modes || svc.meeting_modes.length === 0) {
        return 'Choose at least one meeting mode (in-person or online) for each selected service.';
      }
      if (!svc.qualifications.trim()) {
        return 'Add a brief explanation of your experience or qualifications for each selected service.';
      }
    }
    if (draft.weekly_availability.length === 0) {
      return 'Enable at least one day in your weekly availability schedule.';
    }
    for (const window of draft.weekly_availability) {
      if (
        window.day_of_week < 0 ||
        window.day_of_week > 6 ||
        window.start_minute % 30 !== 0 ||
        window.end_minute % 30 !== 0 ||
        window.end_minute <= window.start_minute
      ) {
        return 'Each weekly availability day must have an end time later than its start time (30-min increments).';
      }
    }
    for (const excl of draft.date_exclusions) {
      if (!isValidIsoDateString(excl.excluded_date)) {
        return `Invalid excluded date "${excl.excluded_date}". Use YYYY-MM-DD format.`;
      }
    }
    return null;
  }

  if (step === 3) {
    if (!isValidOperatingRadiusKm(draft.operating_radius_km)) {
      return 'Select an operating radius (5, 10, 20, 30, or 50 km).';
    }
    if (
      draft.public_area_lat === null ||
      draft.public_area_lng === null ||
      !draft.public_area_label.trim()
    ) {
      return 'Set your Korean address in Step 2 so we can preview your approximate operating zone.';
    }
    if (!draft.payout_bank_name.trim()) {
      return 'Enter your Korean bank name for manual payouts.';
    }
    if (!draft.payout_account_holder.trim()) {
      return 'Enter the bank account holder name.';
    }
    if (!draft.payout_account_number.trim() || draft.payout_account_number.replace(/\D/g, '').length < 6) {
      return 'Enter a valid Korean bank account number.';
    }
    return null;
  }

  return null;
}

export function validateApplicationForSubmit(
  draft: AssistantApplicationDraft,
): { step: number; error: string } | null {
  for (let step = 0; step <= 3; step += 1) {
    const error = validateApplicationStep(step, draft);
    if (error) {
      return { step, error };
    }
  }
  return null;
}

export function normalizeAssistantStatus(raw: unknown): AssistantStatus {
  switch (raw) {
    case 'none':
    case 'draft':
    case 'submitted':
    case 'processing':
    case 'changes_requested':
    case 'approved_setup_required':
    case 'active':
    case 'suspended':
    case 'rejected':
      return raw;
    default:
      return 'none';
  }
}

export function formatAssistantStatusMeta(status: AssistantStatus): {
  label: string;
  bg: string;
  fg: string;
  dot: string;
} {
  switch (status) {
    case 'draft':
      return { label: 'Draft saved', bg: '#EAF0FF', fg: '#1E40AF', dot: '#2F63E8' };
    case 'submitted':
      return { label: 'Submitted', bg: '#FEF3C7', fg: '#92400E', dot: '#D97706' };
    case 'processing':
      return { label: 'In review', bg: '#DBEAFE', fg: '#1E40AF', dot: '#2563EB' };
    case 'changes_requested':
      return { label: 'Changes requested', bg: '#FFEDD5', fg: '#9A3412', dot: '#EA580C' };
    case 'approved_setup_required':
      return { label: 'Approved · Setup needed', bg: '#DCFCE7', fg: '#166534', dot: '#16A34A' };
    case 'active':
      return { label: 'Active Assistant', bg: '#DCFCE7', fg: '#166534', dot: '#16A34A' };
    case 'suspended':
      return { label: 'Suspended', bg: '#FEE2E2', fg: '#991B1B', dot: '#DC2626' };
    case 'rejected':
      return { label: 'Not approved', bg: '#F1F5F9', fg: '#475569', dot: '#64748B' };
    case 'none':
    default:
      return { label: 'Not applied', bg: '#F1F5F9', fg: '#475569', dot: '#64748B' };
  }
}
