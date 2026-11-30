/**
 * The date window every Google Business performance view reads: which calendar days are shown, which equal-length window
 * before it is the comparison, and how much of it Google has not reported yet.
 *
 * Google's Performance API reports a day only after it is finalised (usually 2-3 days late), so:
 * - "Last 7/30/90 days" end on the newest day Google reported, so every day in them has data and the comparison is fair;
 * - Today, Yesterday, This month, Last month and Custom are real calendar days; days Google has not reported yet are
 *   counted in `unreportedDays` and shown as "not reported yet", never as zero.
 * Dates are plain YYYY-MM-DD strings in the business's calendar (no time zone shifts).
 */
import type { Period } from "./constants";

export interface DateWindow {
  period: Period;
  startDate: string;
  endDate: string;
  /** Calendar days in the window, inclusive. */
  days: number;
  previousStartDate: string;
  previousEndDate: string;
  label: string;
  /** Newest day Google reported, or null when nothing is reported yet. */
  latestReported: string | null;
  /** Days at the end of the window that Google has not reported yet. */
  unreportedDays: number;
}

/** Google keeps about 18 months of daily performance; Media360 loads 548 days. */
export const MAX_HISTORY_DAYS = 548;
const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (day: string, delta: number) => toDay(toMs(day) + delta * DAY_MS);
export const daysBetween = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY_MS) + 1;
export const isIsoDay = (value: unknown): value is string => typeof value === "string" && ISO_DAY.test(value) && !Number.isNaN(toMs(value)) && toDay(toMs(value)) === value;

/** Today in the viewer's own calendar, as YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDay(day: string, withYear = true): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m! - 1]}${withYear ? ` ${y}` : ""}`;
}

export function formatRange(start: string, end: string): string {
  if (start === end) return formatDay(start);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDay(start, !sameYear)} – ${formatDay(end)}`;
}

export const PRESET_LABEL: Record<Exclude<Period, "custom">, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  this_month: "This month",
  last_month: "Last month",
};

/**
 * Resolves the window for a period. `from`/`to` are only read for "custom"; an invalid or missing custom range falls back
 * to the last 30 days. Custom ranges are clamped to the loaded history and to today, and swapped when reversed.
 */
export function resolveWindow(period: Period, latestReported: string | null, today: string, from?: string | null, to?: string | null): DateWindow {
  const anchor = latestReported && latestReported < today ? latestReported : today;
  const oldest = addDays(today, -(MAX_HISTORY_DAYS - 1));
  let start: string;
  let end: string;
  let label: string;
  let resolved: Period = period;

  switch (period) {
    case "today":
      start = end = today;
      break;
    case "yesterday":
      start = end = addDays(today, -1);
      break;
    case "7d":
    case "30d":
    case "90d": {
      const n = period === "7d" ? 7 : period === "30d" ? 30 : 90;
      end = anchor;
      start = addDays(anchor, -(n - 1));
      break;
    }
    case "this_month":
      start = `${today.slice(0, 7)}-01`;
      end = today;
      break;
    case "last_month": {
      end = addDays(`${today.slice(0, 7)}-01`, -1);
      start = `${end.slice(0, 7)}-01`;
      break;
    }
    case "custom": {
      if (isIsoDay(from) && isIsoDay(to)) {
        [start, end] = from <= to ? [from, to] : [to, from];
        if (end > today) end = today;
        if (start < oldest) start = oldest;
        if (start > end) start = end;
        break;
      }
      resolved = "30d";
      end = anchor;
      start = addDays(anchor, -29);
      break;
    }
  }

  label = resolved === "custom" ? formatRange(start, end) : PRESET_LABEL[resolved as Exclude<Period, "custom">];
  const days = daysBetween(start, end);
  const previousEndDate = addDays(start, -1);
  const previousStartDate = addDays(previousEndDate, -(days - 1));
  const unreportedDays = latestReported === null ? days : end > latestReported ? Math.min(days, daysBetween(addDays(latestReported, 1), end)) : 0;
  return { period: resolved, startDate: start, endDate: end, days, previousStartDate, previousEndDate, label, latestReported, unreportedDays };
}
