import { toast } from "sonner";
import type { FocusSession, SessionKind, UserSettings } from "@/types";
import { formatTime } from "@/lib/date";
import { formatDuration, MINUTE_MS } from "@/lib/duration";
import { playChime, showNotification } from "@/lib/notify";
import { sessionMs } from "@/lib/analytics/metrics";

export const KIND_LABEL: Record<SessionKind, string> = {
  focus: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
};

/** Tells the person that a session closed by itself. */
export function announceSession(session: FocusSession, settings: UserSettings): void {
  if (session.status === "abandoned") {
    toast("Paused session closed", {
      description: "It was paused for more than 12 hours, so it was marked as discarded.",
      duration: 10_000,
    });
    return;
  }
  const isFocus = session.kind === "focus";
  const title = isFocus ? "Focus session complete" : "Break is over";
  const body = isFocus
    ? `${formatDuration(sessionMs(session))} finished at ${formatTime(session.endedAt)}. Time for a break.`
    : "Ready for the next focus session?";
  toast.success(title, { description: body, duration: 10_000 });

  // Someone returning hours later needs the message, not a ringing alarm.
  if (Date.now() - session.endedAt > 2 * MINUTE_MS) return;
  if (settings.sound) playChime();
  if (settings.notifications && !document.hasFocus()) showNotification(title, body);
}
