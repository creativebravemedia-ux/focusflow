"use client";

import { useId, useState } from "react";
import type { ZodType } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Saves on Enter or when leaving the field, and only if the value is valid. */
export function NumberField({
  label,
  value,
  schema,
  onSave,
}: {
  label: string;
  value: number;
  schema: ZodType<number>;
  onSave: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const parsed = schema.safeParse(draft.trim() === "" ? undefined : Number(draft));
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError(null);
    setDraft(null);
    if (parsed.data !== value) onSave(parsed.data);
  }

  return (
    <div>
      <div className="flex min-h-9 items-center justify-between gap-4">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          value={draft ?? value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === "Enter" && commit()}
          className="w-24 text-right tabular-nums pointer-coarse:h-10"
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-right text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
