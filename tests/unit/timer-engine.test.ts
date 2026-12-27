import { describe, expect, it } from "vitest";
import {
  createTimer,
  dueAt,
  elapsedMs,
  focusRunLength,
  isDue,
  pauseTimer,
  remainingMs,
  resumeTimer,
  settleTimer,
  STALE_PAUSE_MS,
  stopTimer,
  suggestNextKind,
} from "@/lib/timer/engine";
import { sessionMs } from "@/lib/analytics/metrics";
import { HOUR_MS, MINUTE_MS } from "@/lib/duration";
import { at, makeSession } from "./factories";

const T0 = at(2026, 6, 1, 9);
const min = (n: number) => n * MINUTE_MS;
const start = () =>
  createTimer(
    { sessionId: "s", kind: "focus", plannedMs: min(25), taskId: null, taskTitle: null },
    T0,
  );

describe("elapsed time", () => {
  it("comes from timestamps, however long nobody looked", () => {
    expect(elapsedMs(start(), T0 + min(10))).toBe(min(10));
    expect(remainingMs(start(), T0 + min(10))).toBe(min(15));
  });

  it("never exceeds the plan or goes negative", () => {
    expect(elapsedMs(start(), T0 + 5 * HOUR_MS)).toBe(min(25));
    expect(elapsedMs(start(), T0 - HOUR_MS)).toBe(0);
  });

  it("excludes pauses", () => {
    const paused = pauseTimer(start(), T0 + min(10));
    expect(elapsedMs(paused, T0 + min(60))).toBe(min(10));
    expect(dueAt(paused)).toBeNull();
    const resumed = resumeTimer(paused, T0 + min(60));
    expect(elapsedMs(resumed, T0 + min(65))).toBe(min(15));
    expect(dueAt(resumed)).toBe(T0 + min(75));
  });

  it("treats repeated pause and resume as no-ops", () => {
    const paused = pauseTimer(start(), T0 + min(5));
    expect(pauseTimer(paused, T0 + min(9))).toEqual(paused);
    const resumed = resumeTimer(paused, T0 + min(9));
    expect(resumeTimer(resumed, T0 + min(12))).toEqual(resumed);
  });
});

describe("settling", () => {
  it("does nothing before the end", () => {
    expect(isDue(start(), T0 + min(25) - 1)).toBe(false);
    expect(settleTimer(start(), T0 + min(25) - 1)).toBeNull();
  });

  it("dates completion to when it ran out, even after hours of sleep", () => {
    const session = settleTimer(start(), T0 + 8 * HOUR_MS);
    expect(session).toMatchObject({ status: "completed", endedAt: T0 + min(25) });
    expect(session && sessionMs(session)).toBe(min(25));
  });

  it("abandons a pause that was forgotten", () => {
    const paused = pauseTimer(start(), T0 + min(10));
    expect(settleTimer(paused, T0 + min(10) + STALE_PAUSE_MS - 1)).toBeNull();
    expect(settleTimer(paused, T0 + min(10) + STALE_PAUSE_MS)).toMatchObject({
      status: "abandoned",
      endedAt: T0 + min(10),
    });
  });
});

describe("stopping by hand", () => {
  it("keeps the time when ended early", () => {
    const session = stopTimer(start(), "interrupted", T0 + min(12));
    expect(session?.status).toBe("interrupted");
    expect(session && sessionMs(session)).toBe(min(12));
  });

  it("ignores false starts", () => {
    expect(stopTimer(start(), "interrupted", T0 + 59_999)).toBeNull();
  });

  it("records completion if the timer had already run out", () => {
    expect(stopTimer(start(), "abandoned", T0 + min(30))?.status).toBe("completed");
  });
});

describe("cycle", () => {
  const focus = (hour: number) => makeSession(at(2026, 6, 1, hour), 25);

  it("starts with focus", () => expect(suggestNextKind([], 4)).toBe("focus"));

  it("gives a long break after every fourth session", () => {
    expect(suggestNextKind([focus(9)], 4)).toBe("short-break");
    expect(suggestNextKind([focus(9), focus(10), focus(11), focus(12)], 4)).toBe("long-break");
  });

  it("restarts the count after a long break and ignores unfinished sessions", () => {
    const long = makeSession(at(2026, 6, 1, 13), 15, { kind: "long-break" });
    const cut = makeSession(at(2026, 6, 1, 14), 5, { status: "interrupted" });
    expect(focusRunLength([focus(9), focus(10), long, cut])).toBe(0);
    expect(suggestNextKind([focus(9), long], 4)).toBe("focus");
  });
});
