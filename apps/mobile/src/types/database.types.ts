export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  "graphql_public": {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      "graphql": {
        Args: { "extensions"?: Json; "operationName"?: string; "query"?: string; "variables"?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  "public": {
    Tables: {
      "assistant_applications": {
        Row: {
          "auth_user_id": string
          "avatar_url": string | null
          "base_lat": number | null
          "base_lng": number | null
          "bio": string | null
          "consent_accepted": boolean
          "consent_accepted_at": string | null
          "contact_email": string | null
          "created_at": string
          "current_step": number
          "date_exclusions": Json
          "full_name": string | null
          "id": string
          "languages": string[]
          "nationalities"?: string[]
          "nationality": string | null
          "operating_radius_km": number | null
          "payout_account_holder": string | null
          "payout_account_number": string | null
          "payout_bank_name": string | null
          "preferred_contact_handle": string | null
          "preferred_contact_method": string | null
          "private_korean_address": string | null
          "profile_id": string
          "public_area_label": string | null
          "public_area_lat": number | null
          "public_area_lng": number | null
          "reviewed_at": string | null
          "reviewer_note": string | null
          "selected_services": Json
          "status": string
          "submitted_at": string | null
          "updated_at": string
          "weekly_availability": Json
        }
        ComputedFields: never
        Insert: {
          "auth_user_id": string
          "avatar_url"?: string | null
          "base_lat"?: number | null
          "base_lng"?: number | null
          "bio"?: string | null
          "consent_accepted"?: boolean
          "consent_accepted_at"?: string | null
          "contact_email"?: string | null
          "created_at"?: string
          "current_step"?: number
          "date_exclusions"?: Json
          "full_name"?: string | null
          "id"?: string
          "languages"?: string[]
          "nationalities"?: string[]
          "nationality"?: string | null
          "operating_radius_km"?: number | null
          "payout_account_holder"?: string | null
          "payout_account_number"?: string | null
          "payout_bank_name"?: string | null
          "preferred_contact_handle"?: string | null
          "preferred_contact_method"?: string | null
          "private_korean_address"?: string | null
          "profile_id": string
          "public_area_label"?: string | null
          "public_area_lat"?: number | null
          "public_area_lng"?: number | null
          "reviewed_at"?: string | null
          "reviewer_note"?: string | null
          "selected_services"?: Json
          "status"?: string
          "submitted_at"?: string | null
          "updated_at"?: string
          "weekly_availability"?: Json
        }
        Update: {
          "auth_user_id"?: string
          "avatar_url"?: string | null
          "base_lat"?: number | null
          "base_lng"?: number | null
          "bio"?: string | null
          "consent_accepted"?: boolean
          "consent_accepted_at"?: string | null
          "contact_email"?: string | null
          "created_at"?: string
          "current_step"?: number
          "date_exclusions"?: Json
          "full_name"?: string | null
          "id"?: string
          "languages"?: string[]
          "nationalities"?: string[]
          "nationality"?: string | null
          "operating_radius_km"?: number | null
          "payout_account_holder"?: string | null
          "payout_account_number"?: string | null
          "payout_bank_name"?: string | null
          "preferred_contact_handle"?: string | null
          "preferred_contact_method"?: string | null
          "private_korean_address"?: string | null
          "profile_id"?: string
          "public_area_label"?: string | null
          "public_area_lat"?: number | null
          "public_area_lng"?: number | null
          "reviewed_at"?: string | null
          "reviewer_note"?: string | null
          "selected_services"?: Json
          "status"?: string
          "submitted_at"?: string | null
          "updated_at"?: string
          "weekly_availability"?: Json
        }
        Relationships: [
          {
            foreignKeyName: "assistant_applications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "assistant_change_requests": {
        Row: {
          "auth_user_id": string
          "change_type": string
          "created_at": string
          "explanation": string
          "id": string
          "previous_data": Json
          "profile_id": string
          "proposed_data": Json
          "reviewed_at": string | null
          "reviewer_note": string | null
          "status": string
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "auth_user_id": string
          "change_type": string
          "created_at"?: string
          "explanation": string
          "id"?: string
          "previous_data"?: Json
          "profile_id": string
          "proposed_data"?: Json
          "reviewed_at"?: string | null
          "reviewer_note"?: string | null
          "status"?: string
          "updated_at"?: string
        }
        Update: {
          "auth_user_id"?: string
          "change_type"?: string
          "created_at"?: string
          "explanation"?: string
          "id"?: string
          "previous_data"?: Json
          "profile_id"?: string
          "proposed_data"?: Json
          "reviewed_at"?: string | null
          "reviewer_note"?: string | null
          "status"?: string
          "updated_at"?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_change_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "assistant_date_exclusions": {
        Row: {
          "created_at": string
          "excluded_date": string
          "helper_id": string
          "id": string
          "reason": string | null
        }
        ComputedFields: never
        Insert: {
          "created_at"?: string
          "excluded_date": string
          "helper_id": string
          "id"?: string
          "reason"?: string | null
        }
        Update: {
          "created_at"?: string
          "excluded_date"?: string
          "helper_id"?: string
          "id"?: string
          "reason"?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assistant_date_exclusions_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "assistant_private_details": {
        Row: {
          "auth_user_id": string
          "base_lat": number | null
          "base_lng": number | null
          "created_at": string
          "payout_account_holder": string | null
          "payout_account_number": string | null
          "payout_bank_name": string | null
          "preferred_contact_handle": string | null
          "preferred_contact_method": string | null
          "private_korean_address": string | null
          "profile_id": string
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "auth_user_id": string
          "base_lat"?: number | null
          "base_lng"?: number | null
          "created_at"?: string
          "payout_account_holder"?: string | null
          "payout_account_number"?: string | null
          "payout_bank_name"?: string | null
          "preferred_contact_handle"?: string | null
          "preferred_contact_method"?: string | null
          "private_korean_address"?: string | null
          "profile_id": string
          "updated_at"?: string
        }
        Update: {
          "auth_user_id"?: string
          "base_lat"?: number | null
          "base_lng"?: number | null
          "created_at"?: string
          "payout_account_holder"?: string | null
          "payout_account_number"?: string | null
          "payout_bank_name"?: string | null
          "preferred_contact_handle"?: string | null
          "preferred_contact_method"?: string | null
          "private_korean_address"?: string | null
          "profile_id"?: string
          "updated_at"?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_private_details_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "assistant_weekly_availability": {
        Row: {
          "created_at": string
          "day_of_week": number
          "end_minute": number
          "helper_id": string
          "id": string
          "is_active": boolean
          "start_minute": number
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "created_at"?: string
          "day_of_week": number
          "end_minute": number
          "helper_id": string
          "id"?: string
          "is_active"?: boolean
          "start_minute": number
          "updated_at"?: string
        }
        Update: {
          "created_at"?: string
          "day_of_week"?: number
          "end_minute"?: number
          "helper_id"?: string
          "id"?: string
          "is_active"?: boolean
          "start_minute"?: number
          "updated_at"?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_weekly_availability_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "bookings": {
        Row: {
          "assistant_payout_krw": number
          "availability_slot_id": string | null
          "cancellation_reason": string | null
          "cancelled_at": string | null
          "commission_amount_krw": number
          "commission_rate_bps": number
          "completed_at": string | null
          "created_at": string
          "currency": string
          "duration_minutes": number
          "helper_id": string
          "helper_service_id": string | null
          "hourly_rate_krw": number | null
          "id": string
          "meeting_location": string | null
          "meeting_mode": Database["public"]["Enums"]["meeting_mode"]
          "paid_at": string | null
          "payment_method": Database["public"]["Enums"]["payment_method"]
          "payment_reference": string | null
          "payment_status": Database["public"]["Enums"]["payment_status"]
          "payout_completed_at": string | null
          "payout_status": string
          "proposal_note": string | null
          "proposed_by": string | null
          "proposed_end": string | null
          "proposed_start": string | null
          "quoted_price_krw": number
          "reference_code": string
          "refund_status": string
          "refunded_at": string | null
          "scheduled_end": string
          "scheduled_start": string
          "seeker_id": string
          "seeker_notes": string | null
          "service_id": string
          "status": Database["public"]["Enums"]["booking_status"]
          "toss_payment_key": string | null
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "assistant_payout_krw"?: number
          "availability_slot_id"?: string | null
          "cancellation_reason"?: string | null
          "cancelled_at"?: string | null
          "commission_amount_krw"?: number
          "commission_rate_bps"?: number
          "completed_at"?: string | null
          "created_at"?: string
          "currency"?: string
          "duration_minutes"?: number
          "helper_id": string
          "helper_service_id"?: string | null
          "hourly_rate_krw"?: number | null
          "id"?: string
          "meeting_location"?: string | null
          "meeting_mode"?: Database["public"]["Enums"]["meeting_mode"]
          "paid_at"?: string | null
          "payment_method"?: Database["public"]["Enums"]["payment_method"]
          "payment_reference"?: string | null
          "payment_status"?: Database["public"]["Enums"]["payment_status"]
          "payout_completed_at"?: string | null
          "payout_status"?: string
          "proposal_note"?: string | null
          "proposed_by"?: string | null
          "proposed_end"?: string | null
          "proposed_start"?: string | null
          "quoted_price_krw": number
          "reference_code"?: string
          "refund_status"?: string
          "refunded_at"?: string | null
          "scheduled_end": string
          "scheduled_start": string
          "seeker_id": string
          "seeker_notes"?: string | null
          "service_id": string
          "status"?: Database["public"]["Enums"]["booking_status"]
          "toss_payment_key"?: string | null
          "updated_at"?: string
        }
        Update: {
          "assistant_payout_krw"?: number
          "availability_slot_id"?: string | null
          "cancellation_reason"?: string | null
          "cancelled_at"?: string | null
          "commission_amount_krw"?: number
          "commission_rate_bps"?: number
          "completed_at"?: string | null
          "created_at"?: string
          "currency"?: string
          "duration_minutes"?: number
          "helper_id"?: string
          "helper_service_id"?: string | null
          "hourly_rate_krw"?: number | null
          "id"?: string
          "meeting_location"?: string | null
          "meeting_mode"?: Database["public"]["Enums"]["meeting_mode"]
          "paid_at"?: string | null
          "payment_method"?: Database["public"]["Enums"]["payment_method"]
          "payment_reference"?: string | null
          "payment_status"?: Database["public"]["Enums"]["payment_status"]
          "payout_completed_at"?: string | null
          "payout_status"?: string
          "proposal_note"?: string | null
          "proposed_by"?: string | null
          "proposed_end"?: string | null
          "proposed_start"?: string | null
          "quoted_price_krw"?: number
          "reference_code"?: string
          "refund_status"?: string
          "refunded_at"?: string | null
          "scheduled_end"?: string
          "scheduled_start"?: string
          "seeker_id"?: string
          "seeker_notes"?: string | null
          "service_id"?: string
          "status"?: Database["public"]["Enums"]["booking_status"]
          "toss_payment_key"?: string | null
          "updated_at"?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_availability_slot_id_fkey"
            columns: ["availability_slot_id"]
            isOneToOne: false
            referencedRelation: "helper_availability_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_helper_service_id_fkey"
            columns: ["helper_service_id"]
            isOneToOne: false
            referencedRelation: "helper_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          }
        ]
      }
      "direct_messages": {
        Row: {
          "body": string
          "created_at": string
          "helper_id": string
          "id": string
          "seeker_id": string
          "sender_id": string
        }
        ComputedFields: never
        Insert: {
          "body": string
          "created_at"?: string
          "helper_id": string
          "id"?: string
          "seeker_id": string
          "sender_id": string
        }
        Update: {
          "body"?: string
          "created_at"?: string
          "helper_id"?: string
          "id"?: string
          "seeker_id"?: string
          "sender_id"?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "helper_availability_slots": {
        Row: {
          "created_at": string
          "ends_at": string
          "helper_id": string
          "id": string
          "is_booked": boolean
          "starts_at": string
          "timezone": string
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "created_at"?: string
          "ends_at": string
          "helper_id": string
          "id"?: string
          "is_booked"?: boolean
          "starts_at": string
          "timezone"?: string
          "updated_at"?: string
        }
        Update: {
          "created_at"?: string
          "ends_at"?: string
          "helper_id"?: string
          "id"?: string
          "is_booked"?: boolean
          "starts_at"?: string
          "timezone"?: string
          "updated_at"?: string
        }
        Relationships: [
          {
            foreignKeyName: "helper_availability_slots_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      "helper_services": {
        Row: {
          "created_at": string
          "duration_minutes": number
          "helper_id": string
          "id": string
          "is_active": boolean
          "meeting_modes": (Database["public"]["Enums"]["meeting_mode"])[]
          "notes": string | null
          "price_krw": number
          "service_id": string
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "created_at"?: string
          "duration_minutes"?: number
          "helper_id": string
          "id"?: string
          "is_active"?: boolean
          "meeting_modes"?: (Database["public"]["Enums"]["meeting_mode"])[]
          "notes"?: string | null
          "price_krw": number
          "service_id": string
          "updated_at"?: string
        }
        Update: {
          "created_at"?: string
          "duration_minutes"?: number
          "helper_id"?: string
          "id"?: string
          "is_active"?: boolean
          "meeting_modes"?: (Database["public"]["Enums"]["meeting_mode"])[]
          "notes"?: string | null
          "price_krw"?: number
          "service_id"?: string
          "updated_at"?: string
        }
        Relationships: [
          {
            foreignKeyName: "helper_services_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "helper_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          }
        ]
      }
      "platform_settings": {
        Row: {
          "bank_account_holder": string
          "bank_account_number": string
          "bank_name": string
          "bank_transfer_note": string
          "commission_rate_bps": number
          "id": number
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "bank_account_holder"?: string
          "bank_account_number"?: string
          "bank_name"?: string
          "bank_transfer_note"?: string
          "commission_rate_bps"?: number
          "id"?: number
          "updated_at"?: string
        }
        Update: {
          "bank_account_holder"?: string
          "bank_account_number"?: string
          "bank_name"?: string
          "bank_transfer_note"?: string
          "commission_rate_bps"?: number
          "id"?: number
          "updated_at"?: string
        }
        Relationships: []
      }
      "profiles": {
        Row: {
          "accent_color": string | null
          "area": string | null
          "assistant_status": string
          "auth_user_id": string | null
          "availability_summary": string | null
          "avatar_url": string | null
          "bio": string | null
          "city": string
          "country": string | null
          "created_at": string
          "display_name": string
          "hourly_rate_krw": number | null
          "id": string
          "is_active": boolean
          "languages": string[]
          "nationalities"?: string[]
          "operating_radius_km": number | null
          "preferred_language": string
          "profile_published_at": string | null
          "public_area_label": string | null
          "public_area_lat": number | null
          "public_area_lng": number | null
          "role": Database["public"]["Enums"]["profile_role"]
          "slug": string | null
          "tagline": string | null
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "accent_color"?: string | null
          "area"?: string | null
          "assistant_status"?: string
          "auth_user_id"?: string | null
          "availability_summary"?: string | null
          "avatar_url"?: string | null
          "bio"?: string | null
          "city"?: string
          "country"?: string | null
          "created_at"?: string
          "display_name": string
          "hourly_rate_krw"?: number | null
          "id"?: string
          "is_active"?: boolean
          "languages"?: string[]
          "nationalities"?: string[]
          "operating_radius_km"?: number | null
          "preferred_language"?: string
          "profile_published_at"?: string | null
          "public_area_label"?: string | null
          "public_area_lat"?: number | null
          "public_area_lng"?: number | null
          "role"?: Database["public"]["Enums"]["profile_role"]
          "slug"?: string | null
          "tagline"?: string | null
          "updated_at"?: string
        }
        Update: {
          "accent_color"?: string | null
          "area"?: string | null
          "assistant_status"?: string
          "auth_user_id"?: string | null
          "availability_summary"?: string | null
          "avatar_url"?: string | null
          "bio"?: string | null
          "city"?: string
          "country"?: string | null
          "created_at"?: string
          "display_name"?: string
          "hourly_rate_krw"?: number | null
          "id"?: string
          "is_active"?: boolean
          "languages"?: string[]
          "nationalities"?: string[]
          "operating_radius_km"?: number | null
          "preferred_language"?: string
          "profile_published_at"?: string | null
          "public_area_label"?: string | null
          "public_area_lat"?: number | null
          "public_area_lng"?: number | null
          "role"?: Database["public"]["Enums"]["profile_role"]
          "slug"?: string | null
          "tagline"?: string | null
          "updated_at"?: string
        }
        Relationships: []
      }
      "services": {
        Row: {
          "category": string
          "created_at": string
          "default_duration_minutes": number
          "default_hourly_rate_krw": number
          "description": string
          "icon_name": string
          "id": string
          "is_active": boolean
          "max_hourly_rate_krw": number
          "min_hourly_rate_krw": number
          "name": string
          "slug": string
          "sort_order": number
          "updated_at": string
        }
        ComputedFields: never
        Insert: {
          "category": string
          "created_at"?: string
          "default_duration_minutes"?: number
          "default_hourly_rate_krw"?: number
          "description": string
          "icon_name": string
          "id"?: string
          "is_active"?: boolean
          "max_hourly_rate_krw"?: number
          "min_hourly_rate_krw"?: number
          "name": string
          "slug": string
          "sort_order"?: number
          "updated_at"?: string
        }
        Update: {
          "category"?: string
          "created_at"?: string
          "default_duration_minutes"?: number
          "default_hourly_rate_krw"?: number
          "description"?: string
          "icon_name"?: string
          "id"?: string
          "is_active"?: boolean
          "max_hourly_rate_krw"?: number
          "min_hourly_rate_krw"?: number
          "name": string
          "slug": string
          "sort_order"?: number
          "updated_at"?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      "save_assistant_availability": {
        Args: { p_weekly: Json; p_exclusions: Json }
        Returns: undefined
      }
      "complete_assistant_profile_setup": {
        Args: { "p_payload"?: Json }
        Returns: Json
      }
      "count_words": {
        Args: { "p_text": string }
        Returns: number
      }
      "current_profile_id": {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      "get_assistant_busy_intervals": {
        Args: { "p_from"?: string; "p_helper_id": string; "p_to"?: string }
        Returns: {
          "scheduled_end": string
          "scheduled_start": string
        }[]
      }
      "is_current_profile_helper": {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: {
      "booking_status": "pending" | "confirmed" | "in_progress" | "completed" | "cancelled" | "declined"
      "meeting_mode": "in_person" | "video" | "chat"
      "payment_method": "bank_transfer" | "toss"
      "payment_status": "pending" | "confirmed" | "failed" | "refunded"
      "profile_role": "seeker" | "helper"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
    Enums: {},
  },
  "public": {
    Enums: {
      "booking_status": ["pending", "confirmed", "in_progress", "completed", "cancelled", "declined"],
      "meeting_mode": ["in_person", "video", "chat"],
      "payment_method": ["bank_transfer", "toss"],
      "payment_status": ["pending", "confirmed", "failed", "refunded"],
      "profile_role": ["seeker", "helper"],
    },
  },
} as const
