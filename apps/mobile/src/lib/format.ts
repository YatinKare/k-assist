import type { Database } from '../types/database.types';

type MeetingMode = Database['public']['Enums']['meeting_mode'];
type BookingStatus = Database['public']['Enums']['booking_status'];
type PaymentStatus = Database['public']['Enums']['payment_status'];

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function toKstDate(iso: string): Date {
  return new Date(new Date(iso).getTime() + KST_OFFSET_MS);
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

export function formatKrw(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}₩${digits}`;
}

export type HomeCurrencyOption = {
  code:
    | 'USD'
    | 'EUR'
    | 'GBP'
    | 'JPY'
    | 'CNY'
    | 'INR'
    | 'AUD'
    | 'CAD'
    | 'SGD'
    | 'THB'
    | 'PHP'
    | 'VND'
    | 'KRW';
  symbol: string;
  name: string;
  /** Approximate KRW per 1 unit of this currency (display only; KRW is authoritative). */
  krwPerUnit: number;
};

export type HomeCurrencyCode = HomeCurrencyOption['code'];

export const SUPPORTED_HOME_CURRENCIES: readonly HomeCurrencyOption[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', krwPerUnit: 1400 },
  { code: 'EUR', symbol: '€', name: 'Euro', krwPerUnit: 1520 },
  { code: 'GBP', symbol: '£', name: 'British Pound', krwPerUnit: 1780 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', krwPerUnit: 9.2 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', krwPerUnit: 193 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', krwPerUnit: 16.5 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', krwPerUnit: 910 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', krwPerUnit: 1000 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', krwPerUnit: 1040 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', krwPerUnit: 41 },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', krwPerUnit: 24 },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', krwPerUnit: 0.055 },
  { code: 'KRW', symbol: '₩', name: 'Korean Won (KRW only)', krwPerUnit: 1 },
] as const;

const HOME_CURRENCY_MAP: Record<HomeCurrencyCode, HomeCurrencyOption> =
  SUPPORTED_HOME_CURRENCIES.reduce(
    (acc, option) => {
      acc[option.code] = option;
      return acc;
    },
    {} as Record<HomeCurrencyCode, HomeCurrencyOption>,
  );

const REGION_TO_CURRENCY: Record<string, HomeCurrencyCode> = {
  US: 'USD',
  GB: 'GBP',
  UK: 'GBP',
  IN: 'INR',
  JP: 'JPY',
  CN: 'CNY',
  AU: 'AUD',
  CA: 'CAD',
  SG: 'SGD',
  TH: 'THB',
  PH: 'PHP',
  VN: 'VND',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
  BE: 'EUR',
  AT: 'EUR',
  IE: 'EUR',
  PT: 'EUR',
  FI: 'EUR',
  GR: 'EUR',
};

const ZERO_DECIMAL_CURRENCIES = new Set<HomeCurrencyCode>(['JPY', 'VND', 'KRW']);

export function isSupportedHomeCurrency(value: string): value is HomeCurrencyCode {
  return Object.prototype.hasOwnProperty.call(HOME_CURRENCY_MAP, value);
}

export function getHomeCurrencyOption(code: HomeCurrencyCode): HomeCurrencyOption {
  return HOME_CURRENCY_MAP[code] ?? HOME_CURRENCY_MAP.USD;
}

export function detectDefaultHomeCurrency(locale?: string): HomeCurrencyCode {
  let resolvedLocale = locale;
  if (!resolvedLocale) {
    try {
      resolvedLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    } catch {
      return 'USD';
    }
  }
  if (!resolvedLocale) {
    return 'USD';
  }
  const parts = resolvedLocale.replace(/_/g, '-').split('-');
  for (let i = 1; i < parts.length; i += 1) {
    const subtag = parts[i].toUpperCase();
    if (subtag.length === 2 && REGION_TO_CURRENCY[subtag]) {
      return REGION_TO_CURRENCY[subtag];
    }
  }
  return 'USD';
}

export function formatApproxHomeCurrency(
  amountKrw: number,
  currencyCode: HomeCurrencyCode,
): string | null {
  if (currencyCode === 'KRW') {
    return null;
  }
  const option = getHomeCurrencyOption(currencyCode);
  const converted = amountKrw / option.krwPerUnit;
  const sign = converted < 0 ? '-' : '';
  const abs = Math.abs(converted);
  const isZeroDecimal = ZERO_DECIMAL_CURRENCIES.has(currencyCode);

  let formattedNumber: string;
  if (isZeroDecimal || abs >= 10 || abs === 0) {
    formattedNumber = Math.round(abs)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  } else {
    formattedNumber = abs.toFixed(2);
  }

  return `≈ ${sign}${option.symbol}${formattedNumber}`;
}

export function formatKrwWithHome(
  amountKrw: number,
  currencyCode: HomeCurrencyCode,
): string {
  const krw = formatKrw(amountKrw);
  const approx = formatApproxHomeCurrency(amountKrw, currencyCode);
  return approx ? `${krw} (${approx})` : krw;
}

export function getKstDateKey(iso: string): string {
  const d = toKstDate(iso);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function formatKstDateChip(iso: string): {
  weekday: string;
  day: string;
  month: string;
  label: string;
} {
  const d = toKstDate(iso);
  const weekday = WEEKDAYS[d.getUTCDay()];
  const month = MONTHS[d.getUTCMonth()];
  const day = String(d.getUTCDate());
  return {
    weekday,
    day,
    month,
    label: `${weekday}, ${month} ${day}`,
  };
}

export function formatKstFullDate(iso: string): string {
  const d = toKstDate(iso);
  const weekday = WEEKDAYS[d.getUTCDay()];
  const month = MONTHS[d.getUTCMonth()];
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  return `${weekday}, ${month} ${day}, ${year}`;
}

export function formatKstTimeShort(startIso: string, endIso: string): string {
  const start = toKstDate(startIso);
  const end = toKstDate(endIso);
  const startText = `${pad2(start.getUTCHours())}:${pad2(start.getUTCMinutes())}`;
  const endText = `${pad2(end.getUTCHours())}:${pad2(end.getUTCMinutes())}`;
  return `${startText} – ${endText}`;
}

export function formatKstTimeRange(startIso: string, endIso: string): string {
  return `${formatKstTimeShort(startIso, endIso)} KST`;
}

export type PayoutStatus = 'pending' | 'eligible' | 'completed' | 'not_applicable';
export type RefundStatus = 'none' | 'requested' | 'refunded';

export function formatKstMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

export function formatDuration(durationMinutes: number): string {
  const safe = Math.max(0, Math.round(durationMinutes));
  if (safe < 60) {
    return `${safe} min`;
  }
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  const hourLabel = hours === 1 ? '1 hr' : `${hours} hrs`;
  if (mins === 0) {
    return hourLabel;
  }
  return `${hourLabel} ${mins} min`;
}

export function formatMeetingMode(mode: MeetingMode): string {
  switch (mode) {
    case 'in_person':
      return 'In person';
    case 'video':
      return 'Video call';
    case 'chat':
      return 'Online';
  }
}

export function formatBookingStatus(status: BookingStatus): {
  label: string;
  bg: string;
  fg: string;
  dot: string;
} {
  switch (status) {
    case 'pending':
      return { label: 'Pending', bg: '#FEF3C7', fg: '#92400E', dot: '#D97706' };
    case 'confirmed':
      return { label: 'Confirmed', bg: '#DCFCE7', fg: '#166534', dot: '#16A34A' };
    case 'in_progress':
      return { label: 'In progress', bg: '#DBEAFE', fg: '#1E40AF', dot: '#2563EB' };
    case 'completed':
      return { label: 'Completed', bg: '#E0E7FF', fg: '#3730A3', dot: '#4F46E5' };
    case 'cancelled':
      return { label: 'Cancelled', bg: '#F1F5F9', fg: '#475569', dot: '#64748B' };
    case 'declined':
      return { label: 'Declined', bg: '#FEE2E2', fg: '#991B1B', dot: '#DC2626' };
  }
}

export function formatPaymentStatus(status: PaymentStatus): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (status) {
    case 'pending':
      return { label: 'Payment pending', bg: '#FEF3C7', fg: '#92400E' };
    case 'confirmed':
      return { label: 'Payment verified', bg: '#DCFCE7', fg: '#166534' };
    case 'failed':
      return { label: 'Payment failed', bg: '#FEE2E2', fg: '#991B1B' };
    case 'refunded':
      return { label: 'Refunded', bg: '#E0E7FF', fg: '#3730A3' };
  }
}

export function formatPayoutStatus(status: PayoutStatus): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (status) {
    case 'pending':
      return { label: 'Pending', bg: '#FEF3C7', fg: '#92400E' };
    case 'eligible':
      return { label: 'Eligible for payout', bg: '#DBEAFE', fg: '#1E40AF' };
    case 'completed':
      return { label: 'Payout sent', bg: '#DCFCE7', fg: '#166534' };
    case 'not_applicable':
      return { label: 'Not applicable', bg: '#F1F5F9', fg: '#475569' };
  }
}

export function formatRefundStatus(status: RefundStatus): {
  label: string;
  bg: string;
  fg: string;
} | null {
  switch (status) {
    case 'requested':
      return { label: 'Refund requested', bg: '#FFEDD5', fg: '#9A3412' };
    case 'refunded':
      return { label: 'Refunded', bg: '#E0E7FF', fg: '#3730A3' };
    case 'none':
    default:
      return null;
  }
}
