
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
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "bookings": {
                  Row: {
                    "availability_slot_id": string | null,"cancellation_reason": string | null,"cancelled_at": string | null,"created_at": string,"currency": string,"helper_id": string,"helper_service_id": string | null,"id": string,"meeting_location": string | null,"meeting_mode": Database["public"]['Enums']["meeting_mode"],"paid_at": string | null,"payment_method": Database["public"]['Enums']["payment_method"],"payment_reference": string | null,"payment_status": Database["public"]['Enums']["payment_status"],"quoted_price_krw": number,"reference_code": string,"scheduled_end": string,"scheduled_start": string,"seeker_id": string,"seeker_notes": string | null,"service_id": string,"status": Database["public"]['Enums']["booking_status"],"toss_payment_key": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_slot_id"?: string | null,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"currency"?: string,"helper_id": string,"helper_service_id"?: string | null,"id"?: string,"meeting_location"?: string | null,"meeting_mode"?: Database["public"]['Enums']["meeting_mode"],"paid_at"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_reference"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_status"],"quoted_price_krw": number,"reference_code"?: string,"scheduled_end": string,"scheduled_start": string,"seeker_id": string,"seeker_notes"?: string | null,"service_id": string,"status"?: Database["public"]['Enums']["booking_status"],"toss_payment_key"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "availability_slot_id"?: string | null,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"currency"?: string,"helper_id"?: string,"helper_service_id"?: string | null,"id"?: string,"meeting_location"?: string | null,"meeting_mode"?: Database["public"]['Enums']["meeting_mode"],"paid_at"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_reference"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_status"],"quoted_price_krw"?: number,"reference_code"?: string,"scheduled_end"?: string,"scheduled_start"?: string,"seeker_id"?: string,"seeker_notes"?: string | null,"service_id"?: string,"status"?: Database["public"]['Enums']["booking_status"],"toss_payment_key"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_availability_slot_id_fkey"
      columns: ["availability_slot_id"]
isOneToOne: false
      referencedRelation: "helper_availability_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_helper_id_fkey"
      columns: ["helper_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_helper_service_id_fkey"
      columns: ["helper_service_id"]
isOneToOne: false
      referencedRelation: "helper_services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_seeker_id_fkey"
      columns: ["seeker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"direct_messages": {
                  Row: {
                    "body": string,"created_at": string,"helper_id": string,"id": string,"seeker_id": string,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"helper_id": string,"id"?: string,"seeker_id": string,"sender_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"helper_id"?: string,"id"?: string,"seeker_id"?: string,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "direct_messages_helper_id_fkey"
      columns: ["helper_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "direct_messages_seeker_id_fkey"
      columns: ["seeker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "direct_messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"helper_availability_slots": {
                  Row: {
                    "created_at": string,"ends_at": string,"helper_id": string,"id": string,"is_booked": boolean,"starts_at": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at": string,"helper_id": string,"id"?: string,"is_booked"?: boolean,"starts_at": string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string,"helper_id"?: string,"id"?: string,"is_booked"?: boolean,"starts_at"?: string,"timezone"?: string,"updated_at"?: string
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
                },"helper_services": {
                  Row: {
                    "created_at": string,"duration_minutes": number,"helper_id": string,"id": string,"is_active": boolean,"meeting_modes": (Database["public"]['Enums']["meeting_mode"])[],"notes": string | null,"price_krw": number,"service_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_minutes"?: number,"helper_id": string,"id"?: string,"is_active"?: boolean,"meeting_modes"?: (Database["public"]['Enums']["meeting_mode"])[],"notes"?: string | null,"price_krw": number,"service_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"duration_minutes"?: number,"helper_id"?: string,"id"?: string,"is_active"?: boolean,"meeting_modes"?: (Database["public"]['Enums']["meeting_mode"])[],"notes"?: string | null,"price_krw"?: number,"service_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "helper_services_helper_id_fkey"
      columns: ["helper_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "helper_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "accent_color": string | null,"area": string | null,"auth_user_id": string | null,"availability_summary": string | null,"avatar_url": string | null,"bio": string | null,"city": string,"country": string | null,"created_at": string,"display_name": string,"hourly_rate_krw": number | null,"id": string,"is_active": boolean,"languages": (string)[],"preferred_language": string,"role": Database["public"]['Enums']["profile_role"],"slug": string | null,"tagline": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string | null,"area"?: string | null,"auth_user_id"?: string | null,"availability_summary"?: string | null,"avatar_url"?: string | null,"bio"?: string | null,"city"?: string,"country"?: string | null,"created_at"?: string,"display_name": string,"hourly_rate_krw"?: number | null,"id"?: string,"is_active"?: boolean,"languages"?: (string)[],"preferred_language"?: string,"role"?: Database["public"]['Enums']["profile_role"],"slug"?: string | null,"tagline"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accent_color"?: string | null,"area"?: string | null,"auth_user_id"?: string | null,"availability_summary"?: string | null,"avatar_url"?: string | null,"bio"?: string | null,"city"?: string,"country"?: string | null,"created_at"?: string,"display_name"?: string,"hourly_rate_krw"?: number | null,"id"?: string,"is_active"?: boolean,"languages"?: (string)[],"preferred_language"?: string,"role"?: Database["public"]['Enums']["profile_role"],"slug"?: string | null,"tagline"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"services": {
                  Row: {
                    "category": string,"created_at": string,"default_duration_minutes": number,"description": string,"icon_name": string,"id": string,"is_active": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"default_duration_minutes"?: number,"description": string,"icon_name": string,"id"?: string,"is_active"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"default_duration_minutes"?: number,"description"?: string,"icon_name"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "current_profile_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"is_current_profile_helper":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            "booking_status": "pending"|"confirmed"|"in_progress"|"completed"|"cancelled"|"declined","meeting_mode": "in_person"|"video"|"chat","payment_method": "bank_transfer"|"toss","payment_status": "pending"|"confirmed"|"failed"|"refunded","profile_role": "seeker"|"helper"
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
          Enums: {
            
          }
        },"public": {
          Enums: {
            "booking_status": ["pending", "confirmed", "in_progress", "completed", "cancelled", "declined"],"meeting_mode": ["in_person", "video", "chat"],"payment_method": ["bank_transfer", "toss"],"payment_status": ["pending", "confirmed", "failed", "refunded"],"profile_role": ["seeker", "helper"]
          }
        }
} as const
