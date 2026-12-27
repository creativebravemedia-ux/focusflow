"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/shared/basics";
import { SettingsContext } from "@/hooks/use-settings";
import { db } from "@/lib/database/db";
import { getSettings } from "@/lib/database/settings";
import { applyTheme } from "@/lib/theme";

type Status = "opening" | "ready" | "failed" | "outdated";

function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6" role="alert">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{children}</p>
      <Button className="self-start" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </main>
  );
}

/** Opens local storage, then provides settings. Nothing renders on guesses. */
export function DatabaseGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("opening");

  useEffect(() => {
    let mounted = true;
    // Another tab upgraded the schema: let go so it can finish.
    const onVersionChange = () => {
      db.close();
      setStatus("outdated");
    };
    db.on("versionchange", onVersionChange);
    db.open().then(
      () => mounted && setStatus("ready"),
      (error: unknown) => {
        console.error("Could not open the database", error);
        if (mounted) setStatus("failed");
      },
    );
    return () => {
      mounted = false;
      db.on("versionchange").unsubscribe(onVersionChange);
    };
  }, []);

  const settings = useLiveQuery(
    async () => (status === "ready" ? getSettings() : undefined),
    [status],
  );
  const theme = settings?.theme;
  useEffect(() => (theme ? applyTheme(theme) : undefined), [theme]);

  if (status === "failed") {
    return (
      <Problem title="FocusFlow cannot open its storage">
        Your tasks are kept in this browser, and the browser refused access. This can happen in
        private windows, when site data is blocked, or when the device is full. Nothing has been
        deleted.
      </Problem>
    );
  }
  if (status === "outdated") {
    return (
      <Problem title="FocusFlow was updated in another tab">
        Reload this tab to keep working with the new version. Your data is safe.
      </Problem>
    );
  }
  if (!settings) {
    return (
      <div className="mx-auto max-w-5xl p-6 md:pt-10 md:pl-64">
        <PageSkeleton />
      </div>
    );
  }
  return <SettingsContext value={settings}>{children}</SettingsContext>;
}
