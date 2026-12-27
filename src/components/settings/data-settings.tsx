"use client";

import { Download, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Section } from "@/components/shared/basics";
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
import { attempt } from "@/lib/attempt";
import {
  clearAllData,
  importBackup,
  MAX_BACKUP_BYTES,
  parseBackup,
  type Backup,
  type ImportMode,
} from "@/lib/export/backup";
import { downloadBackup } from "@/lib/export/download";

const CONFIRM_WORD = "DELETE";

export function DataSettings() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [clearing, setClearing] = useState(false);
  const [typed, setTyped] = useState("");

  const exportNow = async () => {
    const result = await attempt(downloadBackup, "Could not create the backup");
    if (result.ok) toast.success("Backup downloaded");
  };

  async function readFile(file: File) {
    setError(null);
    if (file.size > MAX_BACKUP_BYTES) {
      setError("This file is too large to be a FocusFlow backup.");
      return;
    }
    try {
      const result = parseBackup(await file.text());
      if (result.ok) setPending(result.backup);
      else setError(result.error);
    } catch {
      setError("This file could not be read.");
    }
  }

  async function runImport(mode: ImportMode) {
    if (!pending) return;
    const result = await attempt(() => importBackup(pending, mode), "Could not import the backup");
    if (!result.ok) return;
    setPending(null);
    toast.success("Backup imported");
  }

  async function clearNow() {
    const result = await attempt(clearAllData, "Could not clear your data");
    if (!result.ok) return;
    setClearing(false);
    toast("All data on this device was cleared");
  }

  const counts = pending?.data;
  return (
    <Section title="Your data">
      <p className="max-w-prose text-muted-foreground">
        Everything is stored in this browser. Clearing the browser&apos;s site data deletes it, so keep
        a backup. The backup file is plain text that anyone who has it can read.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void exportNow()}>
          <Download /> Export backup
        </Button>
        <Button variant="outline" onClick={() => fileInput.current?.click()}>
          <Upload /> Import backup
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            setTyped("");
            setClearing(true);
          }}
        >
          <Trash2 /> Clear all data
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Backup file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Reset, so choosing the same file again still registers.
            event.target.value = "";
            if (file) void readFile(file);
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-3 text-destructive">
          Nothing was imported. {error}
        </p>
      )}

      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Import this backup?</DialogTitle>
            <DialogDescription>
              It holds {counts?.tasks.length} tasks, {counts?.sessions.length} sessions and{" "}
              {counts?.plans.length} daily plans.
            </DialogDescription>
          </DialogHeader>
          <p>
            <strong className="font-semibold">Merge</strong> adds it to what you have. Where both have
            the same item, the most recently edited one is kept.
          </p>
          <p>
            <strong className="font-semibold">Replace</strong> deletes what is on this device first,
            including settings and any running timer.
          </p>
          <div className="mt-1 flex flex-wrap justify-end gap-2">
            <Button variant="destructive" onClick={() => void runImport("replace")}>
              Replace everything
            </Button>
            <Button onClick={() => void runImport("merge")}>Merge</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={clearing}
        onOpenChange={setClearing}
        title="Clear all data?"
        description="Every task, session, plan and setting on this device will be deleted. Without a backup there is no way to get them back."
        confirmLabel="Clear all data"
        confirmDisabled={typed !== CONFIRM_WORD}
        onConfirm={() => void clearNow()}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="confirm-clear">Type {CONFIRM_WORD} to confirm</Label>
          <Input
            id="confirm-clear"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <Button variant="link" className="justify-self-start px-0" onClick={() => void exportNow()}>
            Export a backup first
          </Button>
        </div>
      </ConfirmDialog>
    </Section>
  );
}
