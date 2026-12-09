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

export function formatMeetingMode(mode: MeetingMode): string {
  switch (mode) {
    case 'in_person':
      return 'In person';
    case 'video':
      return 'Video call';
    case 'chat':
      return 'Chat';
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
      return { label: 'Paid', bg: '#DCFCE7', fg: '#166534' };
    case 'failed':
      return { label: 'Payment failed', bg: '#FEE2E2', fg: '#991B1B' };
    case 'refunded':
      return { label: 'Refunded', bg: '#F1F5F9', fg: '#475569' };
  }
}
