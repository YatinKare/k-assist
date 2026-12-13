import type { BookingRecord } from './bookingApi';
import type { DirectMessage } from './messageApi';
import type { Json } from '../types/database.types';

export const CHANGE_REQUEST_LABELS = {
  profile: 'Public profile',
  area: 'Operating area',
  payout: 'Payout account',
  services: 'Services',
  availability: 'Weekly availability',
} as const;

export type AssistantChangeType = keyof typeof CHANGE_REQUEST_LABELS;
type Snapshot = Record<string, Json>;

export function canCompleteBooking(
  booking: Pick<BookingRecord, 'status' | 'scheduledEnd'>,
  now = Date.now(),
): boolean {
  return (booking.status === 'confirmed' || booking.status === 'in_progress') &&
    now >= Date.parse(booking.scheduledEnd);
}

export function maskBankAccount(accountNumber: string | null | undefined): string | null {
  const digits = accountNumber?.replace(/\D/g, '');
  if (!digits) return null;
  return digits.length > 4 ? `•••• ${digits.slice(-4)}` : '••••';
}

export function buildChangeRequest(input: {
  type: AssistantChangeType;
  confirmed: boolean;
  explanation: string;
  previous: Snapshot;
  proposed: Snapshot;
}) {
  if (!input.confirmed) throw new Error('Confirm that you understand the review process.');
  const explanation = input.explanation.trim();
  if (!explanation) throw new Error('Explain why you’re requesting this change.');

  const keys = Object.keys(input.proposed).filter(key =>
    JSON.stringify(input.previous[key] ?? null) !== JSON.stringify(input.proposed[key] ?? null),
  );
  if (!keys.length) throw new Error('Make at least one change before submitting.');
  // Moderation applies a map center, radius, and address as one change.
  const snapshotKeys = input.type === 'area' ? Object.keys(input.proposed) : keys;
  return {
    change_type: input.type,
    explanation,
    previous_data: Object.fromEntries(snapshotKeys.map(key => [key, input.previous[key] ?? null])),
    proposed_data: Object.fromEntries(snapshotKeys.map(key => [key, input.proposed[key]])),
  };
}

export type AssistantConversation = {
  seekerId: string;
  clientName: string;
  latestMessage: DirectMessage;
};

export function groupAssistantConversations(
  messages: readonly DirectMessage[],
  assistantId: string,
  names: ReadonlyMap<string, string> = new Map(),
): AssistantConversation[] {
  const latestByClient = new Map<string, DirectMessage>();
  for (const message of messages) {
    if (message.helperId !== assistantId) continue;
    const previous = latestByClient.get(message.seekerId);
    if (!previous || compareMessages(message, previous) < 0) {
      latestByClient.set(message.seekerId, message);
    }
  }
  return [...latestByClient.values()].sort(compareMessages).map(latestMessage => ({
    seekerId: latestMessage.seekerId,
    clientName: names.get(latestMessage.seekerId)?.trim() || 'Client',
    latestMessage,
  }));
}

function compareMessages(a: DirectMessage, b: DirectMessage): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id);
}
