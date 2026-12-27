import type { UserSettings } from "@/types";

export type Theme = UserSettings["theme"];

/**
 * The saved setting lives in IndexedDB, which cannot be read before first
 * paint. This localStorage copy exists only so the page never flashes the
 * wrong theme.
 */
const STORAGE_KEY = "focusflow:theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Runs inline in <head>, before anything is painted. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${STORAGE_KEY}");document.documentElement.classList.toggle("dark",t==="dark"||(t!=="light"&&matchMedia("${DARK_QUERY}").matches))}catch(e){}`;

/** Applies a theme and, for "system", follows the device. Returns a cleanup. */
export function applyTheme(theme: Theme): () => void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked. The theme still applies for this visit.
  }
  const media = window.matchMedia(DARK_QUERY);
  const update = () =>
    document.documentElement.classList.toggle(
      "dark",
      theme === "dark" || (theme === "system" && media.matches),
    );
  update();
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
