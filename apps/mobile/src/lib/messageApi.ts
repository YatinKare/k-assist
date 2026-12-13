import { groupAssistantConversations } from './assistantDashboard';
import type { Database } from '../types/database.types';
import { getSupabaseClient, isSupabaseConfigured, type BookingSession } from './supabase';

export type DirectMessage = {
  id: string;
  seekerId: string;
  helperId: string;
  senderId: string;
  body: string;
  createdAt: string;
};

type DirectMessageRow = Database['public']['Tables']['direct_messages']['Row'];

const MESSAGE_SELECT = 'id, seeker_id, helper_id, sender_id, body, created_at';
const MAX_MESSAGE_LENGTH = 2000;

function mapDirectMessage(row: DirectMessageRow): DirectMessage {
  return {
    id: row.id,
    seekerId: row.seeker_id,
    helperId: row.helper_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

function assertActiveSignedInSession(session: BookingSession | null | undefined): asserts session is BookingSession {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Messaging is unavailable because Supabase is not configured in this build.',
    );
  }
  if (!session || session.isAnonymous) {
    throw new Error('Sign in with your account to use messaging.');
  }
  if (session.signal.aborted) {
    throw new Error('Your session changed. Reopen this conversation to continue.');
  }
}

async function getMessageAuthorization(session: BookingSession): Promise<string> {
  assertActiveSignedInSession(session);
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) {
    throw normalizeMessageError(error, 'Could not verify your account session.');
  }
  assertActiveSignedInSession(session);

  if (
    !data.session ||
    data.session.user.id !== session.userId ||
    Boolean(data.session.user.is_anonymous)
  ) {
    throw new Error('Your session changed. Sign in again to continue messaging.');
  }

  return `Bearer ${data.session.access_token}`;
}

function normalizeMessageError(error: unknown, fallback: string): Error {
  if (error instanceof Error) {
    if (error.name === 'AbortError' || /abort/i.test(error.message)) {
      return new Error('Your session changed. Reopen this conversation to continue.');
    }
    const maybeCode = (error as { code?: string }).code;
    if (maybeCode === '42501' || /row-level security|permission denied/i.test(error.message)) {
      return new Error('Please sign in with your account to view or send messages.');
    }
    if (/network request failed|failed to fetch/i.test(error.message)) {
      return new Error('Unable to reach the server. Check your connection and try again.');
    }
    return error.message ? new Error(error.message) : new Error(fallback);
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const errObj = error as { message?: unknown; code?: unknown };
    const code = typeof errObj.code === 'string' ? errObj.code : '';
    const message = typeof errObj.message === 'string' ? errObj.message : '';
    if (code === '42501' || /row-level security|permission denied/i.test(message)) {
      return new Error('Please sign in with your account to view or send messages.');
    }
    if (message) {
      return new Error(message);
    }
  }
  return new Error(fallback);
}

export function fetchHelperMessages(helperId: string, session: BookingSession) {
  return fetchConversationMessages(session.userId, helperId, session);
}

export function fetchClientMessagesForAssistant(seekerId: string, session: BookingSession) {
  return fetchConversationMessages(seekerId, session.userId, session);
}

async function fetchConversationMessages(
  seekerId: string,
  helperId: string,
  session: BookingSession,
): Promise<DirectMessage[]> {
  assertActiveSignedInSession(session);
  const client = getSupabaseClient();
  const authorization = await getMessageAuthorization(session);
  assertActiveSignedInSession(session);

  const { data, error } = await client
    .from('direct_messages')
    .select(MESSAGE_SELECT)
    .eq('seeker_id', seekerId)
    .eq('helper_id', helperId)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .order('created_at', { ascending: true });

  assertActiveSignedInSession(session);
  if (error) {
    throw normalizeMessageError(error, 'Could not load your messages.');
  }

  return (data ?? []).map(mapDirectMessage);
}

export function sendHelperMessage(helperId: string, body: string, session: BookingSession) {
  return sendMessage(session.userId, helperId, body, session);
}

export function sendAssistantMessage(seekerId: string, body: string, session: BookingSession) {
  return sendMessage(seekerId, session.userId, body, session);
}

async function sendMessage(
  seekerId: string,
  helperId: string,
  body: string,
  session: BookingSession,
): Promise<DirectMessage> {
  assertActiveSignedInSession(session);

  const trimmed = body.trim();
  if (trimmed.length < 1) {
    throw new Error('Enter a message before sending.');
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error('Messages must be 2,000 characters or fewer.');
  }

  const client = getSupabaseClient();
  const authorization = await getMessageAuthorization(session);
  assertActiveSignedInSession(session);

  const { data, error } = await client
    .from('direct_messages')
    .insert({
      seeker_id: seekerId,
      helper_id: helperId,
      sender_id: session.userId,
      body: trimmed,
    })
    .select(MESSAGE_SELECT)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .single();

  assertActiveSignedInSession(session);
  if (error) {
    throw normalizeMessageError(error, 'Could not send your message. Please try again.');
  }

  return mapDirectMessage(data);
}

export async function fetchAssistantConversations(session: BookingSession) {
  const client = getSupabaseClient();
  const authorization = await getMessageAuthorization(session);
  const latestByClient = new Map<string, DirectMessage>();
  const pageSize = 200;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from('direct_messages')
      .select(MESSAGE_SELECT)
      .eq('helper_id', session.userId)
      .setHeader('Authorization', authorization)
      .abortSignal(session.signal)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);
    assertActiveSignedInSession(session);
    if (error) throw normalizeMessageError(error, 'Could not load your conversations.');
    for (const row of data) {
      if (!latestByClient.has(row.seeker_id)) {
        latestByClient.set(row.seeker_id, mapDirectMessage(row));
      }
    }
    if (data.length < pageSize) break;
  }

  const names = new Map<string, string>();
  const clientIds = [...latestByClient.keys()];
  for (let offset = 0; offset < clientIds.length; offset += pageSize) {
    const { data, error } = await client
      .from('profiles')
      .select('id, display_name')
      .in('id', clientIds.slice(offset, offset + pageSize))
      .setHeader('Authorization', authorization)
      .abortSignal(session.signal);
    assertActiveSignedInSession(session);
    if (error) throw normalizeMessageError(error, 'Could not load client names.');
    for (const profile of data) names.set(profile.id, profile.display_name);
  }
  return groupAssistantConversations([...latestByClient.values()], session.userId, names);
}
