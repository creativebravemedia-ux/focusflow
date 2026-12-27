"use client";

import { CircleCheck, CircleDashed, CircleSlash, History, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, Section } from "@/components/shared/basics";
import { Button } from "@/components/ui/button";
import { attempt } from "@/lib/attempt";
import { sessionMs } from "@/lib/analytics/metrics";
import { deleteSession } from "@/lib/database/timer";
import { formatTime, relativeDay, toDateKey } from "@/lib/date";
import { formatDuration } from "@/lib/duration";
import { KIND_LABEL } from "@/lib/timer/announce";
import type { FocusSession } from "@/types";

const PAGE_SIZE = 15;
const STATUS = {
  completed: { label: "Completed", icon: CircleCheck },
  interrupted: { label: "Ended early", icon: CircleDashed },
  abandoned: { label: "Discarded", icon: CircleSlash },
} as const;

export function SessionHistory({ sessions, today }: { sessions: FocusSession[]; today: string }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [toDelete, setToDelete] = useState<FocusSession | null>(null);

  const days = new Map<string, FocusSession[]>();
  for (const session of sessions.slice(0, limit)) {
    const day = toDateKey(session.endedAt);
    days.set(day, [...(days.get(day) ?? []), session]);
  }

  return (
    <Section title="Session history">
      {sessions.length === 0 && (
        <EmptyState icon={History} title="No sessions yet">
          Sessions of a minute or more are listed here when they end.
        </EmptyState>
      )}
      <div className="space-y-5">
        {[...days].map(([day, entries]) => (
          <div key={day}>
            <h3 className="text-muted-foreground">{relativeDay(day, today)}</h3>
            <ul className="divide-y">
              {entries.map((session) => {
                const status = STATUS[session.status];
                return (
                  <li key={session.id} className="flex items-center gap-3 py-2">
                    <status.icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {session.taskTitle ?? KIND_LABEL[session.kind]}
                      </p>
                      <p className="text-[0.8125rem] text-muted-foreground">
                        {status.label}, {formatTime(session.startedAt)} to {formatTime(session.endedAt)}
                      </p>
                    </div>
                    <span className="tabular-nums">{formatDuration(sessionMs(session))}</span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete session from ${formatTime(session.startedAt)}`}
                      onClick={() => setToDelete(session)}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {sessions.length > limit && (
        <Button variant="outline" className="mt-4" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show older sessions
        </Button>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this session?"
        description="Its time will be removed from your history and analytics for good."
        confirmLabel="Delete session"
        onConfirm={() => {
          if (!toDelete) return;
          void attempt(() => deleteSession(toDelete.id), "Could not delete the session");
          setToDelete(null);
        }}
      />
    </Section>
  );
}
