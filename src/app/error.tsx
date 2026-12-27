"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="max-w-md space-y-3 py-10">
      <h1 className="text-xl font-semibold">This page ran into a problem</h1>
      <p className="text-muted-foreground">
        Your data is still saved on this device. Try again, and if it keeps happening, export a
        backup from Settings.
      </p>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
