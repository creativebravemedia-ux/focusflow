import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  isValidDateKey,
  relativeDay,
  startOfDayMs,
  startOfWeek,
  timeInputToMinutes,
  toDateKey,
} from "@/lib/date";
import { formatClock, formatDuration, HOUR_MS } from "@/lib/duration";

describe("date keys", () => {
  it("rejects impossible dates", () => {
    expect(isValidDateKey("2026-02-28")).toBe(true);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isValidDateKey("2026-2-3")).toBe(false);
  });

  it("crosses months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("stays on calendar days across daylight saving changes", () => {
    // New York: 8 March 2026 has 23 hours, 1 November 2026 has 25.
    expect(startOfDayMs("2026-03-09") - startOfDayMs("2026-03-08")).toBe(23 * HOUR_MS);
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-11-02", "2026-10-31")).toBe(-2);
  });

  it("uses the local day, not UTC", () => {
    expect(toDateKey(new Date(2026, 5, 1, 23, 30))).toBe("2026-06-01");
  });

  it("finds the start of the week for either first day", () => {
    expect(startOfWeek("2026-12-27", 1)).toBe("2026-12-21");
    expect(startOfWeek("2026-12-27", 0)).toBe("2026-12-27");
  });

  it("names nearby days", () => {
    expect(relativeDay("2026-12-28", "2026-12-28")).toBe("Today");
    expect(relativeDay("2026-12-30", "2026-12-28")).toBe("Wednesday");
    expect(relativeDay("2027-01-20", "2026-12-28")).toBe("Jan 20, 2027");
  });
});

describe("formatting", () => {
  it("formats durations without overstating them", () => {
    expect(formatDuration(59_999)).toBe("0m");
    expect(formatDuration(80 * 60_000)).toBe("1h 20m");
    expect(formatDuration(2 * HOUR_MS)).toBe("2h");
  });

  it("formats the clock so it shows 00:00 only at zero", () => {
    expect(formatClock(25 * 60_000)).toBe("25:00");
    expect(formatClock(1)).toBe("00:01");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(65 * 60_000)).toBe("1:05:00");
  });

  it("parses time inputs", () => {
    expect(timeInputToMinutes("09:30")).toBe(570);
    expect(timeInputToMinutes("")).toBeNull();
  });
});
