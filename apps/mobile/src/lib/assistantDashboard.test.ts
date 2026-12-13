// @ts-ignore Node's built-in test runner resolves these at runtime.
import test from 'node:test';
// @ts-ignore Node's built-in assertion module resolves these at runtime.
import assert from 'node:assert/strict';
// @ts-ignore Node's type-stripping runner requires the .ts extension.
import { buildChangeRequest, canCompleteBooking, groupAssistantConversations, maskBankAccount } from './assistantDashboard.ts';
import type { DirectMessage } from './messageApi';

test('completion opens at the scheduled end for a confirmed or in-progress booking', () => {
  const scheduledEnd = '2026-12-14T01:00:00.000Z';
  const booking = { status: 'confirmed', scheduledEnd } as const;
  const end = Date.parse(scheduledEnd);
  assert.equal(canCompleteBooking(booking, end - 1), false);
  assert.equal(canCompleteBooking(booking, end), true);
  assert.equal(canCompleteBooking({ ...booking, status: 'in_progress' }, end + 1), true);
  assert.equal(canCompleteBooking({ ...booking, status: 'pending' }, end + 1), false);
  assert.equal(canCompleteBooking({ ...booking, status: 'completed' }, end + 1), false);
  assert.equal(canCompleteBooking({ ...booking, scheduledEnd: '' }, end + 1), false);
});

test('change requests require review confirmation, an explanation, and a meaningful edit', () => {
  const input = {
    type: 'profile' as const,
    confirmed: true,
    explanation: '  Updated language qualifications  ',
    previous: { bio: 'Current bio', languages: ['Korean'] },
    proposed: { bio: 'Current bio', languages: ['Korean', 'English'] },
  };
  assert.throws(() => buildChangeRequest({ ...input, confirmed: false }), /Confirm/);
  assert.throws(() => buildChangeRequest({ ...input, explanation: '  ' }), /Explain/);
  assert.throws(() => buildChangeRequest({ ...input, proposed: input.previous }), /at least one change/);
  assert.deepEqual(buildChangeRequest(input), {
    change_type: 'profile',
    explanation: 'Updated language qualifications',
    previous_data: { languages: ['Korean'] },
    proposed_data: { languages: ['Korean', 'English'] },
  });
});

test('area changes include the private address and public coordinates together', () => {
  const previous = {
    private_korean_address: 'Example address',
    public_area_lat: 35.1,
    operating_radius_km: 5,
  };
  const proposed = { ...previous, public_area_lat: 35.11, operating_radius_km: 10 };
  const request = buildChangeRequest({
    type: 'area', confirmed: true, explanation: 'Extend my operating radius', previous, proposed,
  });
  assert.deepEqual(request.previous_data, previous);
  assert.deepEqual(request.proposed_data, proposed);
});

test('a missing previous payout account is represented as null in a change request', () => {
  const request = buildChangeRequest({
    type: 'payout',
    confirmed: true,
    explanation: 'Set up my payout account',
    previous: {},
    proposed: { payout_account_number: '123-456-7890' },
  });
  assert.deepEqual(request.previous_data, { payout_account_number: null });
  assert.deepEqual(request.proposed_data, { payout_account_number: '123-456-7890' });
});

test('the bank summary shows at most the last four digits', () => {
  assert.equal(maskBankAccount('123-456-7890'), '•••• 7890');
  assert.equal(maskBankAccount('1234'), '••••');
  assert.equal(maskBankAccount('---'), null);
  assert.equal(maskBankAccount(null), null);
});

test('assistant conversations use the latest incoming or outgoing message for each client', () => {
  const base = {
    helperId: 'assistant', seekerId: 'alex', senderId: 'alex', body: 'Hello',
    createdAt: '2026-12-14T01:00:00Z',
  };
  const messages: DirectMessage[] = [
    { ...base, id: '4', helperId: 'someone-else', createdAt: '2026-12-14T05:00:00Z' },
    { ...base, id: '3', senderId: 'assistant', createdAt: '2026-12-14T03:00:00Z' },
    { ...base, id: '2', seekerId: 'priya', senderId: 'priya', createdAt: '2026-12-14T03:30:00+01:00' },
    { ...base, id: '1' },
    { ...base, id: '5', seekerId: 'assistant', helperId: 'someone-else', senderId: 'assistant' },
  ];
  const conversations = groupAssistantConversations(messages, 'assistant', new Map([['alex', ' Alex Morgan ']]));
  assert.deepEqual(conversations.map(row => [row.seekerId, row.clientName, row.latestMessage.id]), [
    ['alex', 'Alex Morgan', '3'],
    ['priya', 'Client', '2'],
  ]);
});
