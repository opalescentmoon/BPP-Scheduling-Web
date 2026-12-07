/**
 * Pure scheduling rules. Everything date-related is anchored to the clinic's
 * timezone (WIB, Asia/Jakarta, UTC+7, no DST) so the server's own timezone and
 * Postgres' UTC storage never shift a schedule onto another day.
 */
export const APP_TIMEZONE = 'Asia/Jakarta';
const WIB_OFFSET = '+07:00';

const DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Today's date in WIB as `YYYY-MM-DD`. */
export function todayInJakarta(now: Date = new Date()): string {
  return DATE_FORMAT.format(now);
}

/** True when `tanggal` is strictly after today (WIB): the only days that can be booked or changed. */
export function isAfterToday(tanggal: string, now: Date = new Date()): boolean {
  return tanggal > todayInJakarta(now);
}

/** True for a real calendar date in `YYYY-MM-DD` form (rejects 2027-02-30). */
export function isValidDate(tanggal: string): boolean {
  if (!DATE_PATTERN.test(tanggal)) return false;
  const parsed = new Date(`${tanggal}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === tanggal;
}

/** The instant of `HH:mm` WIB on `tanggal`. */
export function toJakartaInstant(tanggal: string, time: string): Date {
  return new Date(`${tanggal}T${time}:00${WIB_OFFSET}`);
}

/** `HH:mm` of an instant, read in WIB. */
export function formatJakartaTime(instant: Date): string {
  return TIME_FORMAT.format(instant);
}

/** Half-open interval overlap: touching ranges (09:00-10:00 and 10:00-11:00) do not overlap. */
export function rangesOverlap(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
): boolean {
  return startA < endB && endA > startB;
}
