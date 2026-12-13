import type { HelperProfile, ServiceItem } from './lib/bookingApi';

export type {
  AssistantAvailabilityData,
  AvailabilitySlot,
  BookingRecord,
  BookingStatus,
  CreateBookingInput,
  HelperOffering,
  HelperProfile,
  MeetingMode,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  PlatformBankSettings,
  RefundStatus,
  ServiceItem,
} from './lib/bookingApi';

export type AppTab = 'services' | 'bookings' | 'account';
export type AppRoleMode = 'seeker' | 'helper';
export type OpenHelper = (helper: HelperProfile, service: ServiceItem) => void;
export type HomeProps = {
  services: ServiceItem[];
  helpers: HelperProfile[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: OpenHelper;
};
