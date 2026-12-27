"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Option<T extends string> {
  value: T;
  label: ReactNode;
}

/** A row of choices built on native radio inputs, so arrow keys just work. */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  disabled,
  className,
}: {
  legend: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className={cn("inline-flex rounded-lg bg-muted p-0.5", className)}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 font-medium whitespace-nowrap text-muted-foreground transition-colors pointer-coarse:h-9 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            "has-checked:bg-card has-checked:text-foreground has-checked:shadow-xs dark:has-checked:bg-accent",
            disabled ? "cursor-not-allowed opacity-60" : "hover:text-foreground",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
