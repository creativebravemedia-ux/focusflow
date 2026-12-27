/**
 * Calendar helpers. A "date key" is a local calendar day formatted YYYY-MM-DD.
 * All arithmetic goes through the local Date constructor so that daylight
 * saving changes never shift a day.
 */
export type WeekStart = 0 | 1;

const pad = (value: number) => String(value).padStart(2, "0");

export function toDateKey(input: Date | number): string {
  const date = typeof input === "number" ? new Date(input) : input;
  const year = String(date.getFullYear()).padStart(4, "0");
  return `${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return toDateKey(fromDateKey(key)) === key;
}

export function addDays(key: string, amount: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

/** Whole calendar days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const a = fromDateKey(from);
  const b = fromDateKey(to);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export function startOfWeek(key: string, weekStart: WeekStart): string {
  const offset = (fromDateKey(key).getDay() - weekStart + 7) % 7;
  return addDays(key, -offset);
}

/** Epoch milliseconds of local midnight at the start of the given day. */
export function startOfDayMs(key: string): number {
  return fromDateKey(key).getTime();
}

export function formatDate(
  key: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
): string {
  return new Intl.DateTimeFormat("en", options).format(fromDateKey(key));
}

export function formatTime(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(ms);
}

/** "Today", "Tomorrow", "Yesterday", a weekday within the week, or a date. */
export function relativeDay(key: string, today: string): string {
  const distance = daysBetween(today, key);
  if (distance === 0) return "Today";
  if (distance === 1) return "Tomorrow";
  if (distance === -1) return "Yesterday";
  if (distance > 1 && distance < 7) return formatDate(key, { weekday: "long" });
  const sameYear = key.slice(0, 4) === today.slice(0, 4);
  return formatDate(key, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** Minutes after midnight as a value for `<input type="time">`. */
export function minutesToTimeInput(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function timeInputToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const total = Number(match[1]) * 60 + Number(match[2]);
  return total < 1440 ? total : null;
}

export function formatMinuteOfDay(minutes: number): string {
  return formatTime(new Date(2000, 0, 1, 0, minutes).getTime());
}
