export const KST_OFFSET_MINUTES = 9 * 60;
const KST_OFFSET_MS = KST_OFFSET_MINUTES * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const BOOKING_INCREMENT_MINUTES = 30;
export const MIN_BOOKING_DURATION_MINUTES = 30;
export const DEFAULT_MAX_BOOKING_DURATION_MINUTES = 240;
export const DEFAULT_HORIZON_DAYS = 21;
export const DEFAULT_COMMISSION_RATE_BPS = 1500;
export const STANDARD_DURATION_OPTIONS = [30, 60, 90, 120, 150, 180, 210, 240] as const;

export type WeeklyAvailabilityRow = {
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startMinute: number; // 0..1410, multiple of 30
  endMinute: number; // 30..1440, multiple of 30
  isActive?: boolean;
};

export type DateExclusionRow = {
  excludedDate: string; // YYYY-MM-DD in KST
  reason?: string | null;
};

export type BusyInterval = {
  startsAt: string; // ISO timestamptz
  endsAt: string; // ISO timestamptz
};

export type LegacyAvailabilitySlot = {
  id: string;
  startsAt: string;
  endsAt: string;
};

export type StartTimeOption = {
  dateKey: string; // YYYY-MM-DD KST
  startMinute: number; // 0..1410
  startsAt: string; // UTC ISO
  label: string; // HH:MM
  maxDurationMinutes: number;
  availableDurations: number[];
  legacySlotId: string | null;
};

export type AvailableDay = {
  dateKey: string; // YYYY-MM-DD KST
  dayOfWeek: number; // 0..6
  startOptions: StartTimeOption[];
};

export type CommissionSplit = {
  quotedPriceKrw: number;
  commissionRateBps: number;
  commissionAmountKrw: number;
  assistantPayoutKrw: number;
};

type TimeInterval = {
  start: number;
  end: number;
};

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

export function formatMinuteOfDay(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

export function kstDateKeyFromDate(date: Date): string {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  return `${kst.getUTCFullYear()}-${pad2(kst.getUTCMonth() + 1)}-${pad2(kst.getUTCDate())}`;
}

export function parseDateKeyParts(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function kstDateKeyToUtcMs(dateKey: string, minuteOfDay = 0): number {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) {
    throw new Error(`Invalid KST date key: ${dateKey}`);
  }
  const midnightUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day) - KST_OFFSET_MS;
  return midnightUtcMs + minuteOfDay * MINUTE_MS;
}

export function kstDayOfWeek(dateKey: string): number {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) {
    throw new Error(`Invalid KST date key: ${dateKey}`);
  }
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) {
    throw new Error(`Invalid KST date key: ${dateKey}`);
  }
  const target = new Date(Date.UTC(parts.year, parts.month - 1, parts.day) + days * DAY_MS);
  return `${target.getUTCFullYear()}-${pad2(target.getUTCMonth() + 1)}-${pad2(target.getUTCDate())}`;
}

export function buildIsoRangeForKstSelection(
  dateKey: string,
  startMinute: number,
  durationMinutes: number,
): { startsAt: string; endsAt: string } {
  const startMs = kstDateKeyToUtcMs(dateKey, startMinute);
  const endMs = startMs + durationMinutes * MINUTE_MS;
  return {
    startsAt: new Date(startMs).toISOString(),
    endsAt: new Date(endMs).toISOString(),
  };
}

export function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  const valid = intervals
    .filter((interval) => Number.isFinite(interval.start) && Number.isFinite(interval.end) && interval.end > interval.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  if (valid.length === 0) return [];

  const merged: TimeInterval[] = [{ ...valid[0] }];
  for (let i = 1; i < valid.length; i += 1) {
    const next = valid[i];
    const current = merged[merged.length - 1];
    if (next.start <= current.end) {
      current.end = Math.max(current.end, next.end);
    } else {
      merged.push({ ...next });
    }
  }
  return merged;
}

export function subtractBusyIntervals(
  windowStart: number,
  windowEnd: number,
  busyIntervals: TimeInterval[],
): TimeInterval[] {
  if (windowEnd <= windowStart) return [];
  const mergedBusy = mergeIntervals(
    busyIntervals
      .map((busy) => ({
        start: Math.max(windowStart, busy.start),
        end: Math.min(windowEnd, busy.end),
      }))
      .filter((busy) => busy.end > busy.start),
  );

  if (mergedBusy.length === 0) {
    return [{ start: windowStart, end: windowEnd }];
  }

  const free: TimeInterval[] = [];
  let cursor = windowStart;
  for (const busy of mergedBusy) {
    if (busy.start > cursor) {
      free.push({ start: cursor, end: busy.start });
    }
    cursor = Math.max(cursor, busy.end);
  }
  if (cursor < windowEnd) {
    free.push({ start: cursor, end: windowEnd });
  }
  return free;
}

function buildDurationsUpTo(maxDurationMinutes: number): number[] {
  const durations: number[] = [];
  for (let d = MIN_BOOKING_DURATION_MINUTES; d <= maxDurationMinutes; d += BOOKING_INCREMENT_MINUTES) {
    durations.push(d);
  }
  return durations;
}

function snapUpToIncrementMs(ms: number, incrementMinutes: number): number {
  const stepMs = incrementMinutes * MINUTE_MS;
  return Math.ceil(ms / stepMs) * stepMs;
}

export function computeAvailableDays(params: {
  weeklyWindows: WeeklyAvailabilityRow[];
  exclusions?: DateExclusionRow[];
  busyIntervals?: BusyInterval[];
  legacySlots?: LegacyAvailabilitySlot[];
  now?: Date;
  horizonDays?: number;
  minLeadMinutes?: number;
  maxDurationMinutes?: number;
}): AvailableDay[] {
  const now = params.now ?? new Date();
  const horizonDays = Math.max(1, params.horizonDays ?? DEFAULT_HORIZON_DAYS);
  const minLeadMinutes = Math.max(0, params.minLeadMinutes ?? BOOKING_INCREMENT_MINUTES);
  const maxDurationCap = Math.max(
    MIN_BOOKING_DURATION_MINUTES,
    Math.floor((params.maxDurationMinutes ?? DEFAULT_MAX_BOOKING_DURATION_MINUTES) / BOOKING_INCREMENT_MINUTES) *
      BOOKING_INCREMENT_MINUTES,
  );

  const earliestMs = now.getTime() + minLeadMinutes * MINUTE_MS;
  const todayKstKey = kstDateKeyFromDate(now);
  const excludedDates = new Set(
    (params.exclusions ?? [])
      .map((entry) => entry.excludedDate.trim())
      .filter((dateStr) => parseDateKeyParts(dateStr) !== null),
  );

  const parsedBusy: TimeInterval[] = (params.busyIntervals ?? [])
    .map((entry) => ({
      start: Date.parse(entry.startsAt),
      end: Date.parse(entry.endsAt),
    }))
    .filter((entry) => Number.isFinite(entry.start) && Number.isFinite(entry.end) && entry.end > entry.start);

  const activeWeekly = params.weeklyWindows.filter(
    (window) =>
      window.isActive !== false &&
      window.dayOfWeek >= 0 &&
      window.dayOfWeek <= 6 &&
      window.startMinute >= 0 &&
      window.endMinute <= 1440 &&
      window.endMinute - window.startMinute >= MIN_BOOKING_DURATION_MINUTES,
  );

  if (activeWeekly.length > 0) {
    const availableDays: AvailableDay[] = [];

    for (let offset = 0; offset < horizonDays; offset += 1) {
      const dateKey = addDaysToDateKey(todayKstKey, offset);
      if (excludedDates.has(dateKey)) {
        continue;
      }

      const dayOfWeek = kstDayOfWeek(dateKey);
      const dayMidnightUtcMs = kstDateKeyToUtcMs(dateKey, 0);
      const dayWindows = activeWeekly.filter((window) => window.dayOfWeek === dayOfWeek);
      if (dayWindows.length === 0) {
        continue;
      }

      const mergedDayWindows = mergeIntervals(
        dayWindows.map((window) => ({
          start: dayMidnightUtcMs + window.startMinute * MINUTE_MS,
          end: dayMidnightUtcMs + window.endMinute * MINUTE_MS,
        })),
      );

      const optionByStartMinute = new Map<number, StartTimeOption>();

      for (const windowInterval of mergedDayWindows) {
        const freeSegments = subtractBusyIntervals(
          windowInterval.start,
          windowInterval.end,
          parsedBusy,
        );

        for (const segment of freeSegments) {
          const firstStartMs = snapUpToIncrementMs(
            Math.max(segment.start, earliestMs),
            BOOKING_INCREMENT_MINUTES,
          );
          const stepMs = BOOKING_INCREMENT_MINUTES * MINUTE_MS;

          for (
            let candidateStartMs = firstStartMs;
            candidateStartMs + MIN_BOOKING_DURATION_MINUTES * MINUTE_MS <= segment.end;
            candidateStartMs += stepMs
          ) {
            const availableSteps = Math.floor((segment.end - candidateStartMs) / stepMs);
            const rawMaxDuration = availableSteps * BOOKING_INCREMENT_MINUTES;
            const maxDuration = Math.min(maxDurationCap, rawMaxDuration);
            if (maxDuration < MIN_BOOKING_DURATION_MINUTES) {
              continue;
            }

            const startMinute = Math.round((candidateStartMs - dayMidnightUtcMs) / MINUTE_MS);
            if (startMinute < 0 || startMinute > 1410) {
              continue;
            }

            const existing = optionByStartMinute.get(startMinute);
            if (!existing || maxDuration > existing.maxDurationMinutes) {
              optionByStartMinute.set(startMinute, {
                dateKey,
                startMinute,
                startsAt: new Date(candidateStartMs).toISOString(),
                label: formatMinuteOfDay(startMinute),
                maxDurationMinutes: maxDuration,
                availableDurations: buildDurationsUpTo(maxDuration),
                legacySlotId: null,
              });
            }
          }
        }
      }

      const startOptions = Array.from(optionByStartMinute.values()).sort(
        (a, b) => a.startMinute - b.startMinute,
      );

      if (startOptions.length > 0) {
        availableDays.push({
          dateKey,
          dayOfWeek,
          startOptions,
        });
      }
    }

    return availableDays;
  }

  // Graceful legacy fallback: assistant has no weekly schedule rows yet.
  const legacySlots = params.legacySlots ?? [];
  if (legacySlots.length === 0) {
    return [];
  }

  const horizonEndKey = addDaysToDateKey(todayKstKey, horizonDays - 1);
  const byDate = new Map<string, StartTimeOption[]>();

  for (const slot of legacySlots) {
    const startMs = Date.parse(slot.startsAt);
    const endMs = Date.parse(slot.endsAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      continue;
    }
    if (startMs < earliestMs) {
      continue;
    }
    const dateKey = kstDateKeyFromDate(new Date(startMs));
    if (dateKey < todayKstKey || dateKey > horizonEndKey) {
      continue;
    }
    if (excludedDates.has(dateKey)) {
      continue;
    }

    const overlapsBusy = parsedBusy.some((busy) => busy.start < endMs && busy.end > startMs);
    if (overlapsBusy) {
      continue;
    }

    const dayMidnightUtcMs = kstDateKeyToUtcMs(dateKey, 0);
    const startMinute = Math.round((startMs - dayMidnightUtcMs) / MINUTE_MS);
    const rawDuration = Math.round((endMs - startMs) / MINUTE_MS);
    const durationMinutes = Math.max(
      MIN_BOOKING_DURATION_MINUTES,
      Math.round(rawDuration / BOOKING_INCREMENT_MINUTES) * BOOKING_INCREMENT_MINUTES,
    );

    const list = byDate.get(dateKey) ?? [];
    list.push({
      dateKey,
      startMinute,
      startsAt: new Date(startMs).toISOString(),
      label: formatMinuteOfDay(startMinute),
      maxDurationMinutes: durationMinutes,
      availableDurations: [durationMinutes],
      legacySlotId: slot.id,
    });
    byDate.set(dateKey, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, options]) => ({
      dateKey,
      dayOfWeek: kstDayOfWeek(dateKey),
      startOptions: options.sort((a, b) => a.startMinute - b.startMinute),
    }));
}

export function findMatchingOrNearestStartOption(
  options: StartTimeOption[],
  pickedMinute: number,
): { exact: StartTimeOption | null; nearest: StartTimeOption | null } {
  if (options.length === 0) {
    return { exact: null, nearest: null };
  }
  const snapped = Math.round(pickedMinute / BOOKING_INCREMENT_MINUTES) * BOOKING_INCREMENT_MINUTES;
  const exact = options.find((opt) => opt.startMinute === snapped) ?? null;
  if (exact) {
    return { exact, nearest: exact };
  }

  let nearest = options[0];
  let bestDiff = Math.abs(options[0].startMinute - snapped);
  for (let i = 1; i < options.length; i += 1) {
    const diff = Math.abs(options[i].startMinute - snapped);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = options[i];
    }
  }
  return { exact: null, nearest };
}

export function calculateBookingPriceKrw(
  hourlyRateKrw: number,
  durationMinutes: number,
): number {
  const safeRate = Math.max(0, hourlyRateKrw);
  const safeDuration = Math.max(0, durationMinutes);
  return Math.round((safeRate * safeDuration) / 60);
}

export function calculateCommissionSplit(
  quotedPriceKrw: number,
  commissionRateBps = DEFAULT_COMMISSION_RATE_BPS,
): CommissionSplit {
  const safePrice = Math.max(0, Math.round(quotedPriceKrw));
  const safeBps = Math.max(0, Math.min(10000, Math.round(commissionRateBps)));
  const commissionAmountKrw = Math.round((safePrice * safeBps) / 10000);
  const assistantPayoutKrw = Math.max(0, safePrice - commissionAmountKrw);
  return {
    quotedPriceKrw: safePrice,
    commissionRateBps: safeBps,
    commissionAmountKrw,
    assistantPayoutKrw,
  };
}
