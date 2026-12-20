import { describe, it, expect } from "vitest";
import {
  getDateKeyInTimeZone,
  isValidTimeZone,
  nextDailyDueAt,
} from "../src/utils/schedule.js";

const HOUR = 60 * 60 * 1000;

function localTime(date, timeZone) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

describe("schedule helpers", () => {
  it("validates IANA timezone names", () => {
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Europe/London")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
  });

  it("rolls over a standard day in a non-UTC timezone", () => {
    // 09:00 IST on 2026-03-07
    const dueAt = new Date("2026-03-07T03:30:00.000Z");
    const next = nextDailyDueAt(dueAt, "Asia/Kolkata");

    expect(next.toISOString()).toBe("2026-03-08T03:30:00.000Z");
    expect(next.getTime() - dueAt.getTime()).toBe(24 * HOUR);
  });

  it("defaults to UTC when no timezone is provided", () => {
    const dueAt = new Date("2026-03-07T14:00:00.000Z");
    const next = nextDailyDueAt(dueAt);
    const explicitUtc = nextDailyDueAt(dueAt, "UTC");

    expect(next.toISOString()).toBe("2026-03-08T14:00:00.000Z");
    expect(explicitUtc.toISOString()).toBe("2026-03-08T14:00:00.000Z");
  });

  it("computes calendar date keys in the requested timezone", () => {
    const instant = new Date("2026-03-07T20:00:00.000Z");
    expect(getDateKeyInTimeZone(instant, "UTC")).toBe("2026-03-07");
    expect(getDateKeyInTimeZone(instant, "Asia/Kolkata")).toBe("2026-03-08");
    expect(getDateKeyInTimeZone(instant, "America/Los_Angeles")).toBe(
      "2026-03-07"
    );
  });

  it("keeps local wall-clock time across the spring-forward DST transition", () => {
    // 09:00 EST (UTC-5) on 2026-03-07; next day is 09:00 EDT (UTC-4).
    const dueAt = new Date("2026-03-07T14:00:00.000Z");
    const next = nextDailyDueAt(dueAt, "America/New_York");

    expect(next.toISOString()).toBe("2026-03-08T13:00:00.000Z");
    expect(next.getTime() - dueAt.getTime()).toBe(23 * HOUR);
    expect(localTime(next, "America/New_York")).toBe("09:00");
  });

  it("keeps local wall-clock time across the fall-back DST transition", () => {
    // 09:00 EDT (UTC-4) on 2026-10-31; next day is 09:00 EST (UTC-5).
    const dueAt = new Date("2026-10-31T13:00:00.000Z");
    const next = nextDailyDueAt(dueAt, "America/New_York");

    expect(next.toISOString()).toBe("2026-11-01T14:00:00.000Z");
    expect(next.getTime() - dueAt.getTime()).toBe(25 * HOUR);
    expect(localTime(next, "America/New_York")).toBe("09:00");
  });
});
