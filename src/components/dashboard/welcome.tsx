"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { attempt } from "@/lib/attempt";
import { updateSettings } from "@/lib/database/settings";
import { createTask } from "@/lib/database/tasks";
import { LIMITS } from "@/lib/validation/schemas";

/** Shown until there is a first task or session. */
export function Welcome({ today, name: savedName }: { today: string; name: string }) {
  const [name, setName] = useState(savedName);
  const [title, setTitle] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    void attempt(async () => {
      await updateSettings({ name });
      await createTask({ title, dueDate: today });
    }, "Could not save your first task");
  }

  return (
    <section className="grid gap-8 rounded-xl border bg-card p-6 sm:p-8 lg:grid-cols-2">
      <div>
        <h2 className="text-lg font-semibold">Start with one thing</h2>
        <p className="mt-2 max-w-prose text-pretty text-muted-foreground">
          Pick a task that matters today. Then press play next to it and work on nothing else until
          the timer ends.
        </p>
        <p className="mt-4 max-w-prose text-pretty text-muted-foreground">
          There is no account. Everything you enter is stored in this browser, on this device, so
          export a backup from Settings now and then.
        </p>
      </div>
      <form onSubmit={submit} className="grid content-start gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="first-task">What needs doing today?</Label>
          <Input
            id="first-task"
            autoComplete="off"
            maxLength={LIMITS.title}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="first-name">
            Your name <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="first-name"
            autoComplete="given-name"
            maxLength={LIMITS.name}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <Button type="submit" className="justify-self-start" disabled={!title.trim()}>
          Add my first task
        </Button>
      </form>
    </section>
  );
}
