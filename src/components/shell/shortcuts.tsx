"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { Kbd } from "@/components/shared/basics";
import { NAV_ITEMS } from "@/components/shell/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSettings } from "@/hooks/use-settings";
import { attempt } from "@/lib/attempt";
import { updateSettings } from "@/lib/database/settings";
import { useUiStore } from "@/stores/ui-store";

const SHORTCUTS: readonly (readonly [string, string])[] = [
  ["N", "New task"],
  ["/", "Search tasks"],
  ["[", "Collapse or expand the sidebar"],
  ...NAV_ITEMS.map((item, i) => [String(i + 1), `Go to ${item.label}`] as const),
  ["?", "Show this list"],
];

function isBusy(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return true;
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    target.closest("input:not([type=radio]), textarea, select, [contenteditable], [role=listbox], [role=menu]")
  ) {
    return true;
  }
  return document.querySelector("[role=dialog], [role=alertdialog]") !== null;
}

export function Shortcuts() {
  const router = useRouter();
  const { sidebarCollapsed } = useSettings();
  const open = useUiStore((state) => state.shortcutsOpen);
  const setOpen = useUiStore((state) => state.setShortcutsOpen);
  const openNewTask = useUiStore((state) => state.openNewTask);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isBusy(event)) return;
    const page = NAV_ITEMS[Number(event.key) - 1];
    if (page) router.push(page.href);
    else if (event.key.toLowerCase() === "n") openNewTask();
    else if (event.key === "/") router.push("/tasks?search");
    else if (event.key === "?") setOpen(true);
    else if (event.key === "[") {
      void attempt(
        () => updateSettings({ sidebarCollapsed: !sidebarCollapsed }),
        "Could not save the sidebar",
      );
    } else return;
    event.preventDefault();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <dl className="divide-y">
          {SHORTCUTS.map(([key, action]) => (
            <div key={key} className="flex items-center justify-between py-2">
              <dt>{action}</dt>
              <dd>
                <Kbd>{key}</Kbd>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
