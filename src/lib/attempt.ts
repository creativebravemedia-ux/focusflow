import { toast } from "sonner";

export type Attempt<T> = { ok: true; value: T } | { ok: false };

/** Runs a write and tells the person if it failed, instead of failing silently. */
export async function attempt<T>(work: () => Promise<T>, failure: string): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    console.error(failure, error);
    const isFull = error instanceof Error && error.name.includes("QuotaExceeded");
    toast.error(failure, {
      description: isFull
        ? "This device is out of storage for this site. Export a backup, then free some space."
        : "Nothing was changed. Please try again.",
    });
    return { ok: false };
  }
}
