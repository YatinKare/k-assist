// @ts-ignore Node's built-in test runner resolves these at runtime.
import test from 'node:test';
// @ts-ignore Node's built-in assertion module resolves these at runtime.
import assert from 'node:assert/strict';
import {
  clampStep,
  countBioWords,
  createEmptyApplicationDraft,
  extractPrivateAvatarPath,
  formatAssistantStatusMeta,
  isPrivateAvatarRef,
  isValidIsoDateString,
  isValidUploadedAvatarUrl,
  MAX_BIO_WORDS,
  minutesToTimeLabel,
  normalizeAssistantStatus,
  pickerDateToMinutes,
  snapMinutesTo30,
  validateApplicationForSubmit,
  validateApplicationStep,
// @ts-ignore Node 22+ strips TypeScript and requires the explicit extension.
} from './assistantApplicationValidation.ts';

test('counts bio words accurately and enforces 200-word ceiling', () => {
  assert.equal(countBioWords(''), 0);
  assert.equal(countBioWords('   hello   world \n korea '), 3);
  const words200 = Array.from({ length: MAX_BIO_WORDS }, (_, i) => `w${i}`).join(' ');
  const words201 = `${words200} extra`;
  assert.equal(countBioWords(words200), 200);
  assert.equal(countBioWords(words201), 201);
});

test('snaps time picker minutes cleanly to 30-minute increments and formats HH:MM', () => {
  assert.equal(snapMinutesTo30(552), 540);
  assert.equal(snapMinutesTo30(556), 570);
  assert.equal(minutesToTimeLabel(540), '09:00');
  assert.equal(minutesToTimeLabel(1050), '17:30');
  assert.equal(minutesToTimeLabel(1440), '24:00');
  assert.equal(pickerDateToMinutes(new Date(2026, 0, 1, 9, 14)), 540);
  assert.equal(pickerDateToMinutes(new Date(2026, 0, 1, 9, 16)), 570);
  assert.equal(pickerDateToMinutes(new Date(2026, 0, 1, 0, 0), true), 1440);
});

test('validates ISO date exclusions strictly', () => {
  assert.equal(isValidIsoDateString('2026-12-25'), true);
  assert.equal(isValidIsoDateString('2026-02-29'), false); // 2026 is not a leap year
  assert.equal(isValidIsoDateString('2028-02-29'), true);
  assert.equal(isValidIsoDateString('25-12-2026'), false);
});

test('validates all 4 steps and complete application submission', () => {
  const draft = createEmptyApplicationDraft({
    fullName: 'Minji Park',
    email: 'minji@example.com',
    nationality: 'United States',
    languages: ['English', 'Korean'],
  });

  // Step 0 requires consent
  assert.ok(validateApplicationStep(0, draft));
  draft.consent_accepted = true;
  assert.equal(validateApplicationStep(0, draft), null);

  // Step 1 requires uploaded headshot, bio, private address + coords, and contact handle
  assert.ok(validateApplicationStep(1, draft));
  draft.avatar_url = 'private-avatar:11111111-2222-4333-8444-555555555555/headshot-1734123456789-abc12345.jpg';
  draft.bio = Array.from({ length: 205 }, () => 'word').join(' ');
  assert.match(validateApplicationStep(1, draft) ?? '', /200 words/);

  draft.bio = 'Friendly bilingual local in Busan helping students and newcomers settle in.';
  draft.private_korean_address = 'Nam-gu, Busan, South Korea';
  draft.base_lat = 35.1365;
  draft.base_lng = 129.0844;
  draft.public_area_lat = 35.1412;
  draft.public_area_lng = 129.0901;
  draft.public_area_label = 'Nam-gu, Busan';
  draft.preferred_contact_method = 'kakaotalk';
  draft.preferred_contact_handle = 'minji_busan';
  assert.equal(validateApplicationStep(1, draft), null);

  // Step 2 requires at least one service with modes + qualifications
  assert.ok(validateApplicationStep(2, draft));
  draft.selected_services = [
    {
      service_id: '00000000-0000-4000-8000-000000000101',
      meeting_modes: ['in_person', 'video'],
      notes: 'Weekday mornings preferred',
      qualifications: 'Helped 12 exchange students open Korean bank accounts.',
    },
  ];
  draft.date_exclusions = [{ excluded_date: '2026-12-25', reason: 'Holiday' }];
  assert.equal(validateApplicationStep(2, draft), null);

  // Step 3 requires valid bank payout details
  assert.ok(validateApplicationStep(3, draft));
  draft.payout_bank_name = 'KB Kookmin Bank';
  draft.payout_account_holder = 'Minji Park';
  draft.payout_account_number = '123401-04-567890';
  assert.equal(validateApplicationStep(3, draft), null);

  // Full submission passes cleanly
  assert.equal(validateApplicationForSubmit(draft), null);
});

test('normalizes assistant statuses and clamps step numbers safely', () => {
  assert.equal(clampStep(-3), 0);
  assert.equal(clampStep(99), 3);
  assert.equal(normalizeAssistantStatus('approved_setup_required'), 'approved_setup_required');
  assert.equal(normalizeAssistantStatus('unknown_value'), 'none');
  assert.equal(formatAssistantStatusMeta('active').label, 'Active Assistant');
  assert.equal(formatAssistantStatusMeta('changes_requested').label, 'Changes requested');
});

test('validates private avatar references strictly and rejects presets or traversal', () => {
  const validPrivate = 'private-avatar:11111111-2222-4333-8444-555555555555/headshot-1734123456789-ab12cd34.jpg';
  assert.equal(isPrivateAvatarRef(validPrivate), true);
  assert.equal(
    extractPrivateAvatarPath(validPrivate),
    '11111111-2222-4333-8444-555555555555/headshot-1734123456789-ab12cd34.jpg',
  );
  assert.equal(isValidUploadedAvatarUrl(validPrivate), true);
  assert.equal(isValidUploadedAvatarUrl('https://example.supabase.co/storage/v1/object/public/assistant-avatars/p1/avatar.jpg'), true);
  assert.equal(isValidUploadedAvatarUrl('preset:ananya'), false);
  assert.equal(isPrivateAvatarRef('private-avatar:../etc/passwd'), false);
  assert.equal(isValidUploadedAvatarUrl('private-avatar:11111111-2222-4333-8444-555555555555/../secret.jpg'), false);
});
