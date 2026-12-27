import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/basics";
import { TasksView } from "@/components/tasks/tasks-view";

export const metadata: Metadata = { title: "My Tasks · FocusFlow" };

export default function TasksPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TasksView />
    </Suspense>
  );
}
