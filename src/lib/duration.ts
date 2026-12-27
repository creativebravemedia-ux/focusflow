export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;

/** Human duration, rounded down to the minute: "0m", "45m", "2h", "1h 20m". */
export function formatDuration(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / MINUTE_MS);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export const formatMinutes = (minutes: number) => formatDuration(minutes * MINUTE_MS);

/** Clock face: "25:00", or "1:05:00" from an hour up. Rounds partial seconds up. */
export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${String(minutes).padStart(2, "0")}:${seconds}`;
}
