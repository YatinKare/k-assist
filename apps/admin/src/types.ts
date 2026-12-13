export interface AdminEnv {
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_PASSWORD_SHA256?: string;
  ADMIN_SESSION_SECRET?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CARTO_BASEMAP_API_KEY?: string;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export type MeetingMode = 'in_person' | 'video' | 'chat';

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

export type ChangeRequestType = 'profile' | 'payout' | 'area' | 'services' | 'availability';
export type ChangeRequestStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';

export type PreferredContactMethod =
  | 'kakaotalk'
  | 'phone_sms'
  | 'whatsapp'
  | 'telegram'
  | 'email';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'declined';

export type PaymentMethod = 'bank_transfer' | 'toss';
export type PaymentStatus = 'pending' | 'confirmed' | 'failed' | 'refunded';
export type PayoutStatus = 'pending' | 'eligible' | 'completed' | 'not_applicable';
export type RefundStatus = 'none' | 'requested' | 'refunded';

export interface SelectedServiceItem {
  service_id: string;
  meeting_modes?: MeetingMode[];
  notes?: string;
  qualifications?: string;
  assigned_hourly_rate_krw?: number | null;
}

export interface WeeklyAvailabilityWindow {
  day_of_week: number;
  start_minute: number;
  end_minute: number;
}

export interface DateExclusionItem {
  excluded_date?: string;
  date?: string;
  reason?: string;
}

export interface AssistantApplicationRow {
  id: string;
  profile_id: string;
  auth_user_id: string;
  status: ApplicationStatus;
  current_step: number;
  consent_accepted: boolean;
  consent_accepted_at: string | null;
  full_name: string | null;
  avatar_url: string | null;
  nationality: string | null;
  nationalities?: string[];
  contact_email: string | null;
  languages: string[];
  bio: string | null;
  private_korean_address: string | null;
  base_lat: number | null;
  base_lng: number | null;
  public_area_lat: number | null;
  public_area_lng: number | null;
  public_area_label: string | null;
  operating_radius_km: number | null;
  preferred_contact_method: PreferredContactMethod | null;
  preferred_contact_handle: string | null;
  selected_services: SelectedServiceItem[];
  weekly_availability: WeeklyAvailabilityWindow[];
  date_exclusions: Array<DateExclusionItem | string>;
  payout_bank_name: string | null;
  payout_account_holder: string | null;
  payout_account_number: string | null;
  reviewer_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  auth_user_id: string | null;
  slug: string | null;
  role: 'seeker' | 'helper';
  display_name: string;
  preferred_language: string;
  languages: string[];
  country: string | null;
  nationalities?: string[];
  city: string;
  area: string | null;
  tagline: string | null;
  bio: string | null;
  avatar_url: string | null;
  accent_color: string | null;
  hourly_rate_krw: number | null;
  availability_summary: string | null;
  is_active: boolean;
  assistant_status: AssistantStatus;
  public_area_lat: number | null;
  public_area_lng: number | null;
  public_area_label: string | null;
  operating_radius_km: number | null;
  profile_published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssistantPrivateDetailsRow {
  profile_id: string;
  auth_user_id: string;
  private_korean_address: string | null;
  base_lat: number | null;
  base_lng: number | null;
  preferred_contact_method: PreferredContactMethod | null;
  preferred_contact_handle: string | null;
  payout_bank_name: string | null;
  payout_account_holder: string | null;
  payout_account_number: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AssistantChangeRequestRow {
  id: string;
  profile_id: string;
  auth_user_id: string;
  change_type: ChangeRequestType;
  explanation: string;
  previous_data: Record<string, unknown>;
  proposed_data: Record<string, unknown>;
  status: ChangeRequestStatus;
  reviewer_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  icon_name: string;
  default_duration_minutes: number;
  default_hourly_rate_krw: number;
  min_hourly_rate_krw: number;
  max_hourly_rate_krw: number;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HelperServiceRow {
  id: string;
  helper_id: string;
  service_id: string;
  price_krw: number;
  duration_minutes: number;
  meeting_modes: MeetingMode[];
  notes: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BookingRow {
  id: string;
  reference_code: string;
  seeker_id: string;
  helper_id: string;
  service_id: string;
  helper_service_id: string | null;
  availability_slot_id: string | null;
  scheduled_start: string;
  scheduled_end: string;
  duration_minutes: number;
  hourly_rate_krw: number | null;
  quoted_price_krw: number;
  currency: string;
  commission_rate_bps: number;
  commission_amount_krw: number;
  assistant_payout_krw: number;
  meeting_mode: MeetingMode;
  meeting_location: string | null;
  seeker_notes: string | null;
  status: BookingStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  paid_at: string | null;
  payout_status: PayoutStatus;
  payout_completed_at: string | null;
  refund_status: RefundStatus;
  refunded_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
  seeker?: { id: string; display_name: string } | null;
  helper?: { id: string; display_name: string; area: string | null; city: string | null } | null;
  service?: { id: string; slug: string; name: string } | null;
}

export interface PlatformSettingsRow {
  id: number;
  bank_name: string;
  bank_account_holder: string;
  bank_account_number: string;
  bank_transfer_note: string;
  commission_rate_bps: number;
  updated_at: string;
}
