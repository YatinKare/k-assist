import {
  getAssistantSessionAuthorization,
  type DateExclusionDraft,
  type WeeklyAvailabilityWindow,
} from './assistantApplicationApi';
import { buildChangeRequest } from './assistantDashboard';
import { getSupabaseClient, type BookingSession } from './supabase';

async function authorize(session: BookingSession) {
  if (session.isAnonymous) throw new Error('Sign in to manage your Assistant dashboard.');
  return getAssistantSessionAuthorization(session);
}

export async function fetchAssistantListings(session: BookingSession) {
  const authorization = await authorize(session);
  const { data, error } = await getSupabaseClient()
    .from('helper_services')
    .select('id, service_id, price_krw, meeting_modes, is_active, services(name, icon_name)')
    .eq('helper_id', session.userId)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .order('service_id');
  if (error) throw new Error(error.message);
  return data;
}

export type AssistantListing = Awaited<ReturnType<typeof fetchAssistantListings>>[number];

export async function setAssistantListingActive(id: string, isActive: boolean, session: BookingSession) {
  const authorization = await authorize(session);
  const { data, error } = await getSupabaseClient()
    .from('helper_services')
    .update({ is_active: isActive })
    .eq('id', id)
    .eq('helper_id', session.userId)
    .select('id, is_active')
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .single();
  if (error) throw new Error(error.message);
  return data.is_active;
}

export async function fetchAssistantHours(session: BookingSession): Promise<{
  windows: WeeklyAvailabilityWindow[];
  exclusions: DateExclusionDraft[];
}> {
  const authorization = await authorize(session);
  const client = getSupabaseClient();
  const [weekly, exclusions] = await Promise.all([
    client.from('assistant_weekly_availability')
      .select('day_of_week, start_minute, end_minute')
      .eq('helper_id', session.userId)
      .eq('is_active', true)
      .setHeader('Authorization', authorization)
      .abortSignal(session.signal)
      .order('day_of_week')
      .order('start_minute'),
    client.from('assistant_date_exclusions')
      .select('excluded_date, reason')
      .eq('helper_id', session.userId)
      .setHeader('Authorization', authorization)
      .abortSignal(session.signal)
      .order('excluded_date'),
  ]);
  if (weekly.error) throw new Error(weekly.error.message);
  if (exclusions.error) throw new Error(exclusions.error.message);
  return { windows: weekly.data, exclusions: exclusions.data.map(({ excluded_date, reason }) => ({ excluded_date, reason: reason ?? undefined })) };
}

export async function saveAssistantHours(
  windows: WeeklyAvailabilityWindow[],
  exclusions: DateExclusionDraft[],
  session: BookingSession,
) {
  const authorization = await authorize(session);
  const { error } = await getSupabaseClient()
    .rpc('save_assistant_availability', { p_weekly: windows, p_exclusions: exclusions })
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal);
  if (error) throw new Error(error.message);
}

export async function fetchPendingAssistantChanges(session: BookingSession) {
  const authorization = await authorize(session);
  const { data, error } = await getSupabaseClient()
    .from('assistant_change_requests')
    .select('id, change_type, created_at')
    .eq('auth_user_id', session.userId)
    .eq('status', 'pending')
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitAssistantChange(
  input: Parameters<typeof buildChangeRequest>[0],
  session: BookingSession,
) {
  const change = buildChangeRequest(input);
  const authorization = await authorize(session);
  const { data, error } = await getSupabaseClient()
    .from('assistant_change_requests')
    .insert({ ...change, profile_id: session.userId, auth_user_id: session.userId })
    .select('id, change_type, created_at')
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .single();
  if (error) throw new Error('Couldn’t submit your change request. Please try again.');
  return data;
}
