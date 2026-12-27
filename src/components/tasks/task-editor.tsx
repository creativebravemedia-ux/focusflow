"use client";

import { Trash2 } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTasks } from "@/hooks/use-data";
import { attempt } from "@/lib/attempt";
import { createTask, EMPTY_TASK, updateTask } from "@/lib/database/tasks";
import { listCategories } from "@/lib/tasks/selectors";
import { taskInputSchema } from "@/lib/validation/schemas";
import { useUiStore } from "@/stores/ui-store";
import type { Task, TaskInput } from "@/types";

export const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
] as const;

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function TaskForm({
  task,
  initial,
  onDone,
}: {
  task: Task | null;
  initial: TaskInput;
  onDone: () => void;
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof TaskInput, string>>>({});
  const [saving, setSaving] = useState(false);
  const askToDelete = useUiStore((state) => state.askToDelete);
  const categories = listCategories(useTasks() ?? []);
  const set = (change: Partial<TaskInput>) => setValues((current) => ({ ...current, ...change }));

  const describe = (field: keyof TaskInput) => ({
    id: `${id}-${field}`,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined,
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = taskInputSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message])),
      );
      const first = parsed.error.issues[0].path[0];
      document.getElementById(`${id}-${String(first)}`)?.focus();
      return;
    }
    setSaving(true);
    const result = await attempt<unknown>(
      () => (task ? updateTask(task.id, parsed.data) : createTask(parsed.data)),
      "Could not save the task",
    );
    setSaving(false);
    if (!result.ok) return;
    toast.success(task ? "Task updated" : "Task added");
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field id={`${id}-title`} label="Title" error={errors.title}>
        <Input
          {...describe("title")}
          autoFocus
          autoComplete="off"
          value={values.title}
          onChange={(event) => set({ title: event.target.value })}
        />
      </Field>
      <Field id={`${id}-description`} label="Description" error={errors.description}>
        <Textarea
          {...describe("description")}
          rows={3}
          className="max-h-60"
          value={values.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-dueDate`} label="Due date" error={errors.dueDate}>
          <Input
            {...describe("dueDate")}
            type="date"
            value={values.dueDate ?? ""}
            onChange={(event) => set({ dueDate: event.target.value || null })}
          />
        </Field>
        <Field id={`${id}-category`} label="Category" error={errors.category}>
          <Input
            {...describe("category")}
            autoComplete="off"
            list={`${id}-categories`}
            placeholder="Work, Home, Study…"
            value={values.category}
            onChange={(event) => set({ category: event.target.value })}
          />
          <datalist id={`${id}-categories`}>
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </Field>
      </div>
      <div className="grid gap-1.5">
        <span aria-hidden className="font-medium">
          Priority
        </span>
        <Segmented
          legend="Priority"
          options={PRIORITY_OPTIONS}
          value={values.priority}
          onChange={(priority) => set({ priority })}
        />
      </div>
      <div className="mt-1 flex items-center justify-end gap-2">
        {task && (
          <Button
            type="button"
            variant="ghost"
            className="mr-auto text-destructive"
            onClick={() => {
              onDone();
              askToDelete(task);
            }}
          >
            <Trash2 /> Delete
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {task ? "Save changes" : "Add task"}
        </Button>
      </div>
    </form>
  );
}

export function TaskEditor() {
  const { editor, editorKey, closeEditor } = useUiStore();
  const task = editor && "task" in editor ? editor.task : null;
  const defaults = editor && "defaults" in editor ? editor.defaults : {};
  return (
    // Clicking outside does not close it, so a stray click cannot lose a draft.
    <Dialog
      open={editor !== null}
      onOpenChange={(open) => !open && closeEditor()}
      disablePointerDismissal
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription className="sr-only">Only the title is required.</DialogDescription>
        </DialogHeader>
        {editor && (
          <TaskForm
            key={editorKey}
            task={task}
            initial={task ?? { ...EMPTY_TASK, ...defaults }}
            onDone={closeEditor}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
