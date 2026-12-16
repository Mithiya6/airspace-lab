export const DAY_MS = 24 * 60 * 60 * 1000

/** Raw sightings stay this long after the daily roll-up. */
export const SIGHTINGS_RETENTION_MS = 7 * DAY_MS

/**
 * Rows deleted per nightly run. Each delete is a D1 write, and the
 * observed_at index can count a second write for the same row.
 */
export const SIGHTING_DELETE_CAP = 20_000

/** UTC calendar day `YYYY-MM-DD` for an instant. */
export function utcDayString(atMs: number): string {
  return new Date(atMs).toISOString().slice(0, 10)
}

/** UTC midnight for `YYYY-MM-DD`. */
export function utcDayStartMs(day: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) throw new Error(`invalid UTC day ${day}`)
  const year = Number(match[1])
  const month = Number(match[2])
  const date = Number(match[3])
  return Date.UTC(year, month - 1, date)
}

/** True when this sighting is past retention and its UTC day has been rolled up. */
export function sightingReadyToDelete(observedAt: number, cutoffMs: number, dayWasRolledUp: boolean): boolean {
  return observedAt < cutoffMs && dayWasRolledUp
}
