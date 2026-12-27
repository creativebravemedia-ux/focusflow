"use client";

import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { attempt } from "@/lib/attempt";
import { createTask } from "@/lib/database/tasks";
import { LIMITS } from "@/lib/validation/schemas";
import { useUiStore } from "@/stores/ui-store";
import type { Task, TaskInput } from "@/types";

/** Type a title, press Enter, keep going. */
export function QuickAdd({
  label,
  defaults = {},
  onCreated,
}: {
  label: string;
  defaults?: Partial<TaskInput>;
  onCreated?: (task: Task) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const openNewTask = useUiStore((state) => state.openNewTask);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    const result = await attempt(async () => {
      const task = await createTask({ ...defaults, title });
      await onCreated?.(task);
    }, "Could not add the task");
    if (result.ok) setTitle("");
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        maxLength={LIMITS.title}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        className="h-9 pointer-coarse:h-10"
      />
      <Button type="submit" className="h-9" disabled={!title.trim()}>
        <Plus /> Add
      </Button>
      {!onCreated && (
        <Button
          type="button"
          variant="outline"
          className="h-9 max-sm:hidden"
          onClick={() => {
            openNewTask({ ...defaults, title });
            setTitle("");
          }}
        >
          More options
        </Button>
      )}
    </form>
  );
}
