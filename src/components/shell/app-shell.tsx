"use client";

import { Keyboard, PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { DatabaseGate } from "@/components/shell/database-gate";
import { NAV_ITEMS, type NavItem } from "@/components/shell/navigation";
import { Shortcuts } from "@/components/shell/shortcuts";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { TimerPill } from "@/components/shell/timer-pill";
import { TimerWatcher } from "@/components/shell/timer-watcher";
import { DeleteTaskDialog } from "@/components/tasks/delete-task-dialog";
import { TaskEditor } from "@/components/tasks/task-editor";
import { useSettings } from "@/hooks/use-settings";
import { attempt } from "@/lib/attempt";
import { updateSettings } from "@/lib/database/settings";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="FocusFlow home"
      className="flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <svg aria-hidden viewBox="0 0 32 32" className="size-7 shrink-0 text-primary">
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path
          d="M8 10h16M8 16h10M8 22h5"
          className="stroke-primary-foreground"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      {!compact && <span className="text-base">FocusFlow</span>}
    </Link>
  );
}

function SidebarLink({ item, compact }: { item: NavItem; compact: boolean }) {
  const active = usePathname() === item.href;
  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={compact ? item.label : undefined}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-lg px-2.5 font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        active && "bg-accent text-foreground",
        compact && "justify-center px-0",
      )}
    >
      <item.icon aria-hidden className={cn("size-4 shrink-0", active && "text-primary")} />
      {!compact && item.label}
    </Link>
  );
  if (!compact) return link;
  return (
    <Tooltip>
      <TooltipTrigger render={link} />
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

function Sidebar() {
  const { sidebarCollapsed: compact } = useSettings();
  const showShortcuts = useUiStore((state) => state.setShortcutsOpen);
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col gap-5 border-r bg-sidebar py-4 transition-[width] duration-200 md:flex",
        compact ? "w-16 px-2.5" : "w-58 px-3",
      )}
    >
      <div className={cn("flex", compact ? "justify-center" : "px-1.5")}>
        <Logo compact={compact} />
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5">
        {NAV_ITEMS.map((item) => (
          <SidebarLink key={item.href} item={item} compact={compact} />
        ))}
      </nav>
      <TimerPill compact={compact} />
      <div className={cn("flex items-center gap-1", compact && "flex-col")}>
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Keyboard shortcuts"
          onClick={() => showShortcuts(true)}
        >
          <Keyboard />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={cn(!compact && "ml-auto")}
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!compact}
          onClick={() =>
            void attempt(
              () => updateSettings({ sidebarCollapsed: !compact }),
              "Could not save the sidebar",
            )
          }
        >
          {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
      </div>
    </aside>
  );
}

function MobileHeader() {
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b bg-background px-4 md:hidden">
      <div className="flex-1">
        <Logo />
      </div>
      <TimerPill compact />
      <ThemeToggle />
      <Link
        href="/settings"
        aria-label="Settings"
        className={buttonVariants({ variant: "ghost", size: "icon" })}
      >
        <Settings />
      </Link>
    </div>
  );
}

/** Settings sits in the mobile header, which leaves five roomy tabs. */
function MobileTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV_ITEMS.filter((item) => item.href !== "/settings").map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground outline-none focus-visible:bg-accent",
              active && "text-primary",
            )}
          >
            <item.icon aria-hidden className="size-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <DatabaseGate>
        <a
          href="#content"
          className="fixed top-2 left-2 z-50 -translate-y-16 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:translate-y-0"
        >
          Skip to content
        </a>
        <div className="flex min-h-dvh">
          <Sidebar />
          <div className="min-w-0 flex-1">
            <MobileHeader />
            <main
              id="content"
              tabIndex={-1}
              className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 outline-none sm:px-8 md:pt-10 md:pb-16"
            >
              {children}
            </main>
          </div>
        </div>
        <MobileTabs />
        <TimerWatcher />
        <Shortcuts />
        <TaskEditor />
        <DeleteTaskDialog />
      </DatabaseGate>
      <Toaster position="bottom-right" mobileOffset={{ bottom: 72 }} />
    </TooltipProvider>
  );
}
