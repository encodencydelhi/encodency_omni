import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveWindow, formatRange } from "../lib/date-window";
import { buildMetricSeriesBetween, sumMetric } from "../data/selectors";
import type { LocationPerformance } from "../types";
import { lastReportedDay } from "../live/google-business-api";

const TODAY = "2026-11-30";
const LATEST = "2026-11-27"; // Google is 3 days behind

describe("Google Business date window", () => {
  it("rolling presets end on the newest reported day, so every day has data", () => {
    const w = resolveWindow("30d", LATEST, TODAY);
    assert.equal(w.endDate, LATEST);
    assert.equal(w.startDate, "2026-10-29");
    assert.equal(w.days, 30);
    assert.equal(w.unreportedDays, 0);
    assert.equal(w.previousEndDate, "2026-10-28");
    assert.equal(w.previousStartDate, "2026-09-29");
  });

  it("today and yesterday are real calendar days and say they are not reported yet", () => {
    const today = resolveWindow("today", LATEST, TODAY);
    assert.deepEqual([today.startDate, today.endDate, today.days, today.unreportedDays], [TODAY, TODAY, 1, 1]);
    const yesterday = resolveWindow("yesterday", LATEST, TODAY);
    assert.deepEqual([yesterday.startDate, yesterday.endDate, yesterday.previousStartDate], ["2026-11-29", "2026-11-29", "2026-11-28"]);
    assert.equal(resolveWindow("yesterday", "2026-11-29", TODAY).unreportedDays, 0);
  });

  it("this month and last month follow the calendar", () => {
    const now = resolveWindow("this_month", LATEST, TODAY);
    assert.deepEqual([now.startDate, now.endDate, now.days, now.unreportedDays], ["2026-11-01", TODAY, 30, 3]);
    const last = resolveWindow("last_month", LATEST, TODAY);
    assert.deepEqual([last.startDate, last.endDate, last.days], ["2026-10-01", "2026-10-31", 31]);
    assert.deepEqual([last.previousStartDate, last.previousEndDate], ["2026-08-31", "2026-09-30"]);
  });

  it("custom ranges are swapped when reversed, clamped to today, and fall back to 30 days when invalid", () => {
    const w = resolveWindow("custom", LATEST, TODAY, "2026-11-20", "2026-11-10");
    assert.deepEqual([w.period, w.startDate, w.endDate, w.days], ["custom", "2026-11-10", "2026-11-20", 11]);
    assert.equal(w.label, "10 Nov – 20 Nov 2026");
    assert.equal(resolveWindow("custom", LATEST, TODAY, "2026-11-25", "2027-01-05").endDate, TODAY);
    const bad = resolveWindow("custom", LATEST, TODAY, "2026-02-30", "x");
    assert.deepEqual([bad.period, bad.days], ["30d", 30]);
  });

  it("with nothing reported yet, every day is unreported", () => {
    assert.equal(resolveWindow("7d", null, TODAY).unreportedDays, 7);
  });

  it("formats ranges across years", () => {
    assert.equal(formatRange("2025-12-25", "2026-01-05"), "25 Dec 2025 – 5 Jan 2026");
    assert.equal(formatRange("2026-11-05", "2026-11-05"), "5 Nov 2026");
  });

  it("sums only the days inside the window, across locations", () => {
    const point = (date: string, n: number) => ({ date, values: { BUSINESS_IMPRESSIONS_DESKTOP_SEARCH: n } }) as unknown as LocationPerformance["series"][number];
    const performance = [
      { locationId: "a", series: [point("2026-11-01", 1), point("2026-11-02", 2), point("2026-11-03", 4)] },
      { locationId: "b", series: [point("2026-11-02", 10), point("2026-11-03", 20)] },
    ] as LocationPerformance[];
    const series = buildMetricSeriesBetween(performance, ["a", "b"], "2026-11-02", "2026-11-03");
    assert.deepEqual(series.map((p) => p.date), ["2026-11-02", "2026-11-03"]);
    assert.equal(sumMetric(series, "searchImpressions"), 36);
    assert.equal(sumMetric(buildMetricSeriesBetween(performance, ["a"], "2026-11-01", "2026-11-30"), "searchImpressions"), 7);
  });
});

describe("newest reported day", () => {
  it("ignores the trailing days Google lists without a value", () => {
    const response = { series: [
      { date: "2026-11-26", values: { CALL_CLICKS: 2 } },
      { date: "2026-11-27", values: { BUSINESS_IMPRESSIONS_MOBILE_MAPS: 5, CALL_CLICKS: 0 } },
      { date: "2026-11-28", values: { CALL_CLICKS: 0 } },
      { date: "2026-11-30", values: {} },
    ] } as unknown as Parameters<typeof lastReportedDay>[0];
    assert.equal(lastReportedDay(response), "2026-11-27");
    assert.equal(lastReportedDay(null), null);
  });
});
