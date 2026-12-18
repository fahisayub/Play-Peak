export const KEEP_DAILY = 7;
export const KEEP_WEEKLY = 4;

/** Newest first. The names sort by date, so a plain sort is a date sort. */
const newestFirst = (keys: string[]) => [...keys].sort().reverse();

/** Which stored backups to delete: keep the newest 7 daily and the newest 4 weekly (docs/OPERATIONS.md section 5). */
export function backupsToDelete(existing: { daily: string[]; weekly: string[] }): string[] {
  return [
    ...newestFirst(existing.daily).slice(KEEP_DAILY),
    ...newestFirst(existing.weekly).slice(KEEP_WEEKLY),
  ];
}

const pad = (n: number) => String(n).padStart(2, '0');
const dateOf = (when: Date) =>
  `${when.getUTCFullYear()}-${pad(when.getUTCMonth() + 1)}-${pad(when.getUTCDate())}`;

/** `daily/2026-12-16.bak`, and on a Sunday also `weekly/2026-12-20.bak`. */
export function namesFor(when: Date): string[] {
  const day = dateOf(when);
  return when.getUTCDay() === 0 ? [`daily/${day}.bak`, `weekly/${day}.bak`] : [`daily/${day}.bak`];
}
