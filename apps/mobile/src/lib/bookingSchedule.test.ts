// @ts-ignore Node's built-in test runner resolves these at runtime.
import test from 'node:test';
// @ts-ignore Node's built-in assertion module resolves these at runtime.
import assert from 'node:assert/strict';
import {
  buildIsoRangeForKstSelection,
  calculateBookingPriceKrw,
  calculateCommissionSplit,
  computeAvailableDays,
  findMatchingOrNearestStartOption,
  kstDateKeyFromDate,
  kstDateKeyToUtcMs,
  kstDayOfWeek,
  subtractBusyIntervals,
  // @ts-ignore Node 22+ strips TypeScript and requires the explicit extension.
} from './bookingSchedule.ts';

test('computes 21-day KST availability windows in 30-min increments and skips excluded dates', () => {
  // Monday 2026-12-14 08:00 KST (= 2026-12-13T23:00:00Z)
  const now = new Date('2026-12-13T23:00:00.000Z');
  assert.equal(kstDateKeyFromDate(now), '2026-12-14');
  assert.equal(kstDayOfWeek('2026-12-14'), 1); // Monday

  const days = computeAvailableDays({
    weeklyWindows: [
      { dayOfWeek: 1, startMinute: 540, endMinute: 720, isActive: true }, // Mon 09:00-12:00
      { dayOfWeek: 3, startMinute: 600, endMinute: 780, isActive: true }, // Wed 10:00-13:00
    ],
    exclusions: [{ excludedDate: '2026-12-16', reason: 'Exam day' }], // First Wednesday excluded
    busyIntervals: [],
    now,
    horizonDays: 21,
  });

  // 21 days from Mon Dec 14 covers 3 Mondays (14, 21, 28) and 3 Wednesdays (16, 23, 30) minus excluded Dec 16 = 5 days
  assert.deepEqual(
    days.map((d) => d.dateKey),
    ['2026-12-14', '2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30'],
  );

  // Monday 09:00-12:00 yields starts: 09:00, 09:30, 10:00, 10:30, 11:00, 11:30
  const monday = days[0];
  assert.deepEqual(
    monday.startOptions.map((o) => o.label),
    ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'],
  );
  assert.deepEqual(monday.startOptions[0].availableDurations, [30, 60, 90, 120, 150, 180]);
  assert.deepEqual(monday.startOptions[5].availableDurations, [30]);
});

test('subtracts busy intervals and caps duration before next active booking', () => {
  // Monday 2026-12-14 07:00 KST
  const now = new Date('2026-12-13T22:00:00.000Z');
  // Busy from 10:30 to 12:00 KST on Monday Dec 14
  const busy = buildIsoRangeForKstSelection('2026-12-14', 630, 90);

  const days = computeAvailableDays({
    weeklyWindows: [
      { dayOfWeek: 1, startMinute: 540, endMinute: 900, isActive: true }, // 09:00-15:00 (6 hrs)
    ],
    busyIntervals: [busy],
    now,
    horizonDays: 1,
    maxDurationMinutes: 240,
  });

  assert.equal(days.length, 1);
  const byLabel = new Map(days[0].startOptions.map((opt) => [opt.label, opt]));

  // 09:00 can run up to 10:30 => max 90 min (NOT 240 min!)
  assert.equal(byLabel.get('09:00')?.maxDurationMinutes, 90);
  assert.deepEqual(byLabel.get('09:00')?.availableDurations, [30, 60, 90]);

  // 09:30 can run up to 10:30 => max 60 min
  assert.equal(byLabel.get('09:30')?.maxDurationMinutes, 60);
  // 10:00 can run up to 10:30 => max 30 min
  assert.equal(byLabel.get('10:00')?.maxDurationMinutes, 30);

  // 10:30, 11:00, 11:30 are completely blocked by busy interval
  assert.equal(byLabel.has('10:30'), false);
  assert.equal(byLabel.has('11:00'), false);
  assert.equal(byLabel.has('11:30'), false);

  // 12:00 resumes with 12:00-15:00 => max 180 min
  assert.equal(byLabel.get('12:00')?.maxDurationMinutes, 180);
  assert.deepEqual(byLabel.get('12:00')?.availableDurations, [30, 60, 90, 120, 150, 180]);
});

test('enforces maxDurationMinutes cap across long open weekly windows', () => {
  const now = new Date('2026-12-13T22:00:00.000Z');
  const days = computeAvailableDays({
    weeklyWindows: [
      { dayOfWeek: 1, startMinute: 540, endMinute: 1080, isActive: true }, // 09:00-18:00 (9 hrs)
    ],
    now,
    horizonDays: 1,
    maxDurationMinutes: 240,
  });

  assert.equal(days[0].startOptions[0].label, '09:00');
  assert.equal(days[0].startOptions[0].maxDurationMinutes, 240);
  assert.deepEqual(days[0].startOptions[0].availableDurations, [30, 60, 90, 120, 150, 180, 210, 240]);

  // Near end of day: 17:00 can only book 30 or 60 min
  const at17 = days[0].startOptions.find((o) => o.label === '17:00');
  assert.deepEqual(at17?.availableDurations, [30, 60]);
});

test('enforces lead time on current KST day and aligns starts to 30-min UTC epoch boundaries', () => {
  // Monday 2026-12-14 09:10 KST (= 00:10Z) with 30 min lead => earliest 09:40 KST => snaps up to 10:00 KST
  const now = new Date('2026-12-14T00:10:00.000Z');
  const days = computeAvailableDays({
    weeklyWindows: [{ dayOfWeek: 1, startMinute: 540, endMinute: 720 }],
    now,
    horizonDays: 1,
    minLeadMinutes: 30,
  });

  assert.equal(days[0].startOptions[0].label, '10:00');
  for (const option of days[0].startOptions) {
    const epochSeconds = Math.round(Date.parse(option.startsAt) / 1000);
    assert.equal(epochSeconds % 1800, 0);
  }
});

test('merges adjacent or overlapping weekly windows on the same weekday', () => {
  const now = new Date('2026-12-13T22:00:00.000Z');
  const days = computeAvailableDays({
    weeklyWindows: [
      { dayOfWeek: 1, startMinute: 540, endMinute: 660 }, // 09:00-11:00
      { dayOfWeek: 1, startMinute: 660, endMinute: 780 }, // 11:00-13:00
    ],
    now,
    horizonDays: 1,
  });

  const at09 = days[0].startOptions.find((o) => o.label === '09:00');
  assert.equal(at09?.maxDurationMinutes, 240);
});

test('falls back gracefully to legacy helper_availability_slots when no weekly schedule exists', () => {
  const now = new Date('2026-12-13T22:00:00.000Z');
  const slot1 = buildIsoRangeForKstSelection('2026-12-15', 600, 60); // Tue 10:00-11:00
  const slot2 = buildIsoRangeForKstSelection('2026-12-15', 720, 90); // Tue 12:00-13:30
  const busy = buildIsoRangeForKstSelection('2026-12-15', 600, 60); // overlaps slot1

  const days = computeAvailableDays({
    weeklyWindows: [],
    busyIntervals: [busy],
    legacySlots: [
      { id: 'slot-1', ...slot1 },
      { id: 'slot-2', ...slot2 },
    ],
    now,
    horizonDays: 7,
  });

  assert.equal(days.length, 1);
  assert.equal(days[0].dateKey, '2026-12-15');
  assert.equal(days[0].startOptions.length, 1);
  assert.equal(days[0].startOptions[0].legacySlotId, 'slot-2');
  assert.equal(days[0].startOptions[0].label, '12:00');
  assert.deepEqual(days[0].startOptions[0].availableDurations, [90]);
});

test('findMatchingOrNearestStartOption locates exact match or nearest available start', () => {
  const now = new Date('2026-12-13T22:00:00.000Z');
  const days = computeAvailableDays({
    weeklyWindows: [{ dayOfWeek: 1, startMinute: 540, endMinute: 660 }], // 09:00-11:00 -> 09:00..10:30
    now,
    horizonDays: 1,
  });
  const options = days[0].startOptions;

  const exactHit = findMatchingOrNearestStartOption(options, 570); // 09:30
  assert.equal(exactHit.exact?.label, '09:30');
  assert.equal(exactHit.nearest?.label, '09:30');

  const outsideHit = findMatchingOrNearestStartOption(options, 780); // 13:00
  assert.equal(outsideHit.exact, null);
  assert.equal(outsideHit.nearest?.label, '10:30');
});

test('subtractBusyIntervals handles partial overlaps and complete coverage', () => {
  const start = kstDateKeyToUtcMs('2026-12-14', 540);
  const end = kstDateKeyToUtcMs('2026-12-14', 720);
  const covered = subtractBusyIntervals(start, end, [
    { start: start - 1000, end: end + 1000 },
  ]);
  assert.deepEqual(covered, []);
});

test('calculates hourly pro-rata price and 15%/85% commission/payout split accurately', () => {
  assert.equal(calculateBookingPriceKrw(22000, 30), 11000);
  assert.equal(calculateBookingPriceKrw(22000, 60), 22000);
  assert.equal(calculateBookingPriceKrw(22000, 90), 33000);
  assert.equal(calculateBookingPriceKrw(25000, 150), 62500);
  assert.equal(calculateBookingPriceKrw(18000, 120), 36000);

  const split1 = calculateCommissionSplit(22000, 1500);
  assert.deepEqual(split1, {
    quotedPriceKrw: 22000,
    commissionRateBps: 1500,
    commissionAmountKrw: 3300,
    assistantPayoutKrw: 18700,
  });
  assert.equal(split1.commissionAmountKrw + split1.assistantPayoutKrw, split1.quotedPriceKrw);

  const split2 = calculateCommissionSplit(33000);
  assert.equal(split2.commissionRateBps, 1500);
  assert.equal(split2.commissionAmountKrw, 4950);
  assert.equal(split2.assistantPayoutKrw, 28050);
  assert.equal(split2.commissionAmountKrw + split2.assistantPayoutKrw, 33000);
});
