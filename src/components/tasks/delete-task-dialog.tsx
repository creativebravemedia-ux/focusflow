"use client";

import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { attempt } from "@/lib/attempt";
import { deleteTask } from "@/lib/database/tasks";
import { useUiStore } from "@/stores/ui-store";

export function DeleteTaskDialog() {
  const task = useUiStore((state) => state.taskToDelete);
  const ask = useUiStore((state) => state.askToDelete);

  async function confirm() {
    if (!task) return;
    const result = await attempt(() => deleteTask(task.id), "Could not delete the task");
    if (!result.ok) return;
    ask(null);
    toast("Task deleted");
  }

  return (
    <ConfirmDialog
      open={task !== null}
      onOpenChange={(open) => !open && ask(null)}
      title="Delete this task?"
      description={
        <>
          “{task?.title}” will be removed for good, including from your plans. Focus time you spent
          on it stays in your history.
        </>
      }
      confirmLabel="Delete task"
      onConfirm={() => void confirm()}
    />
  );
}
