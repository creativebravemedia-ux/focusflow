import { describe, expect, it } from "vitest";
import {
  consistency,
  dailySeries,
  firstActiveDay,
  focusMsByDay,
  indexDays,
  progress,
  weeklySeries,
} from "@/lib/analytics/metrics";
import { MINUTE_MS } from "@/lib/duration";
import { at, makeSession, makeTask } from "./factories";

const min = (n: number) => n * MINUTE_MS;

describe("focus time", () => {
  it("counts interrupted sessions but not abandoned ones or breaks", () => {
    const day = at(2026, 6, 1, 9);
    const totals = focusMsByDay([
      makeSession(day, 25),
      makeSession(day, 10, { status: "interrupted" }),
      makeSession(day, 20, { status: "abandoned" }),
      makeSession(day, 5, { kind: "short-break" }),
    ]);
    expect(totals.get("2026-06-01")).toBe(min(35));
  });

  it("splits a session at midnight", () => {
    const totals = focusMsByDay([makeSession(at(2026, 6, 1, 23, 50), 25)]);
    expect(totals.get("2026-06-01")).toBe(min(10));
    expect(totals.get("2026-06-02")).toBe(min(15));
  });
});

describe("series", () => {
  const index = indexDays(
    [makeSession(at(2026, 6, 1, 9), 25), makeSession(at(2026, 6, 9, 9), 50)],
    [makeTask({ status: "completed", completedAt: at(2026, 6, 9, 12) })],
  );

  it("fills days without data with zeros", () => {
    const days = dailySeries(index, "2026-06-09", 3);
    expect(days.map((d) => d.focusMs)).toEqual([0, 0, min(50)]);
    expect(days[2]).toMatchObject({ date: "2026-06-09", sessions: 1, tasks: 1 });
  });

  it("groups by calendar week", () => {
    const weeks = weeklySeries(index, "2026-06-10", 2, 1);
    expect(weeks.map((w) => w.date)).toEqual(["2026-06-01", "2026-06-08"]);
    expect(weeks.map((w) => w.focusMs)).toEqual([min(25), min(50)]);
  });
});

describe("consistency", () => {
  const on = (day: number) => makeSession(at(2026, 6, day, 9), 25);

  it("is empty without sessions", () => {
    expect(consistency([], "2026-06-10")).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      activeDays: 0,
      windowDays: 0,
    });
  });

  it("keeps a streak alive until a full day is missed", () => {
    const sessions = [on(1), on(2), on(3), on(8), on(9)];
    expect(consistency(sessions, "2026-06-10")).toEqual({
      currentStreak: 2,
      longestStreak: 3,
      activeDays: 5,
      windowDays: 10,
    });
    expect(consistency(sessions, "2026-06-11").currentStreak).toBe(0);
  });
});

it("finds the first active day from sessions or tasks", () => {
  const task = makeTask({ status: "completed", completedAt: at(2026, 5, 3, 9) });
  expect(firstActiveDay([makeSession(at(2026, 6, 1), 25)], [task])).toBe("2026-05-03");
  expect(firstActiveDay([], [])).toBeNull();
});

it("clamps progress", () => {
  expect(progress(150, 100)).toBe(1);
  expect(progress(1, 0)).toBe(0);
});
