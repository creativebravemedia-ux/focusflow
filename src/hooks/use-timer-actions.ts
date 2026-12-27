"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSettings } from "@/hooks/use-settings";
import { attempt } from "@/lib/attempt";
import { db } from "@/lib/database/db";
import {
  pauseActiveTimer,
  resumeActiveTimer,
  startActiveTimer,
  stopActiveTimer,
} from "@/lib/database/timer";
import { formatDuration } from "@/lib/duration";
import { sessionMs } from "@/lib/analytics/metrics";
import { plannedMsFor } from "@/lib/timer/engine";
import { announceSession } from "@/lib/timer/announce";
import { useUiStore } from "@/stores/ui-store";
import type { SessionKind, Task } from "@/types";

export function useTimerActions() {
  const settings = useSettings();
  const router = useRouter();

  async function start(kind: SessionKind, taskId: string | null) {
    const result = await attempt(
      () =>
        startActiveTimer({
          kind,
          plannedMs: plannedMsFor(kind, settings),
          taskId: kind === "focus" ? taskId : null,
        }),
      "Could not start the timer",
    );
    if (result.ok) useUiStore.getState().setNext({ nextKind: null });
  }

  return {
    start,

    /** Starts focusing on a task and shows the timer. */
    async focusOn(task: Task) {
      if (await db.activeTimer.get("active")) {
        toast.info("A timer is already running", {
          description: "Finish it first, or switch its task on the Focus page.",
        });
      } else {
        useUiStore.getState().setNext({ nextTaskId: task.id });
        await start("focus", task.id);
      }
      router.push("/focus");
    },

    async pause() {
      const result = await attempt(() => pauseActiveTimer(), "Could not pause the timer");
      if (result.ok && result.value) announceSession(result.value, settings);
    },

    resume: () => attempt(() => resumeActiveTimer(), "Could not resume the timer"),

    async stop(outcome: "interrupted" | "abandoned") {
      const result = await attempt(() => stopActiveTimer(outcome), "Could not stop the timer");
      if (!result.ok) return;
      const session = result.value;
      if (session?.status === "completed") announceSession(session, settings);
      else if (!session) toast("Timer reset", { description: "Under a minute, so it was not recorded." });
      else if (outcome === "abandoned") {
        toast("Session discarded", { description: "It stays in history but does not count." });
      } else toast.success(`${formatDuration(sessionMs(session))} saved`);
    },
  };
}
