import type { HelperProfile, ServiceItem } from './lib/bookingApi';

export type {
  AvailabilitySlot,
  BookingRecord,
  BookingStatus,
  CreateBookingInput,
  HelperOffering,
  HelperProfile,
  MeetingMode,
  PaymentMethod,
  PaymentStatus,
  ServiceItem,
} from './lib/bookingApi';

export type AppTab = 'services' | 'bookings';
export type OpenHelper = (helper: HelperProfile, sourceTag: number, service: ServiceItem) => void;
export type HomeProps = {
  services: ServiceItem[];
  helpers: HelperProfile[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: OpenHelper;
};
