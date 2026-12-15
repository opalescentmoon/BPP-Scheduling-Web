import type {
  LogActorType,
  LogSource,
  ScheduleStatus,
  ScheduleView,
} from './schedules.types.js';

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

const WEEKDAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIMEZONE,
  weekday: 'short',
});

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const OPERATIONAL_START_TIME = '09:00';
export const OPERATIONAL_END_TIME = '16:00';

export const DEFAULT_AUTO_COMPLETE_GRACE_HOURS = 2;
export const DEFAULT_AUTO_COMPLETE_INTERVAL_MINUTES = 5;
export const AUTO_COMPLETE_LOG_REASON =
  'Status otomatis berubah menjadi Selesai setelah melewati masa tenggang';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Computes the WIB-consistent cutoff instant (`now - graceHours`).
 * Because `Schedules.waktuSelesai` is stored as a Postgres `timestamptz`
 * created from `toJakartaInstant` (`Asia/Jakarta`, fixed UTC+7, no DST),
 * comparing `waktuSelesai <= cutoff` is exact regardless of server timezone.
 */
export function computeAutoCompleteCutoff(
  graceHours: number = DEFAULT_AUTO_COMPLETE_GRACE_HOURS,
  now: Date = new Date(),
): Date {
  const safeHours =
    Number.isFinite(graceHours) && graceHours >= 0
      ? graceHours
      : DEFAULT_AUTO_COMPLETE_GRACE_HOURS;
  return new Date(now.getTime() - safeHours * HOUR_MS);
}

/** True when `waktuSelesai` has passed the grace period relative to `now` (WIB). */
export function isPastGracePeriod(
  waktuSelesai: Date,
  graceHours: number = DEFAULT_AUTO_COMPLETE_GRACE_HOURS,
  now: Date = new Date(),
): boolean {
  return (
    waktuSelesai.getTime() <= computeAutoCompleteCutoff(graceHours, now).getTime()
  );
}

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

/** Day of week in WIB (`0` = Minggu, `1` = Senin, ..., `6` = Sabtu). */
export function getJakartaDayOfWeek(tanggal: string): number {
  const weekday = WEEKDAY_FORMAT.format(toJakartaInstant(tanggal, '00:00'));
  return WEEKDAY_INDEX[weekday] ?? -1;
}

/** True when `tanggal` falls on a bureau operational day (Senin–Sabtu, WIB). */
export function isOperationalDay(tanggal: string): boolean {
  const day = getJakartaDayOfWeek(tanggal);
  return day >= 1 && day <= 6;
}

/**
 * True when `[waktuMulai, waktuSelesai]` on `tanggal` lies within bureau
 * operational hours (`09:00`–`16:00` WIB) with `waktuSelesai > waktuMulai`.
 */
export function isWithinOperationalHours(
  tanggal: string,
  waktuMulai: Date,
  waktuSelesai: Date,
): boolean {
  const opening = toJakartaInstant(tanggal, OPERATIONAL_START_TIME);
  const closing = toJakartaInstant(tanggal, OPERATIONAL_END_TIME);
  return (
    waktuMulai.getTime() >= opening.getTime() &&
    waktuSelesai.getTime() <= closing.getTime() &&
    waktuSelesai.getTime() > waktuMulai.getTime()
  );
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

export interface ScheduleLogSnapshotMeta {
  source?: LogSource;
  actorType?: LogActorType;
  actorRole?: string;
  statusBefore?: ScheduleStatus;
  statusAfter?: ScheduleStatus;
  reason?: string;
}

/** JSON snapshot stored in Logs.dataSebelum/dataSesudah (read by the frontend's parseScheduleSnapshot). */
export function buildScheduleLogSnapshot(
  view: ScheduleView | null,
  meta?: ScheduleLogSnapshotMeta,
): string {
  if (!view) return '-';
  return JSON.stringify({
    tanggal: view.tanggal,
    waktuMulai: view.waktuMulai,
    waktuSelesai: view.waktuSelesai,
    ruangan: view.room.namaRuangan,
    clientId: view.client.id,
    klien: view.client.nama,
    layanan: view.service.namaLayanan,
    professionId: view.profession.id,
    professionUserId: view.profession.userId,
    psikologTerapis: view.profession.nama,
    jenisProfesi: view.profession.jenisProfesi,
    bidangKeahlian: view.profession.bidangKeahlian,
    status: view.status,
    ...(meta?.source ? { source: meta.source } : {}),
    ...(meta?.actorType ? { actorType: meta.actorType } : {}),
    ...(meta?.actorRole ? { actorRole: meta.actorRole } : {}),
    ...(meta?.statusBefore ? { statusBefore: meta.statusBefore } : {}),
    ...(meta?.statusAfter ? { statusAfter: meta.statusAfter } : {}),
    ...(meta?.reason ? { reason: meta.reason } : {}),
  });
}

/** One availability entry of a profession; times are Jakarta `HH:mm` of the day-window. */
export interface AvailabilityWindow {
  tanggalMulai: string;
  tanggalSelesai: string;
  waktuMulai: string;
  waktuSelesai: string;
  status: boolean;
}

/**
 * True when the whole slot fits inside one "Tersedia" (`status: true`) entry that covers the date.
 * Times are compared as Jakarta times of day, never as instants: a multi-day entry stores its
 * times anchored to its first day.
 */
export function isSlotWithinAvailability(
  tanggal: string,
  waktuMulai: string,
  waktuSelesai: string,
  windows: AvailabilityWindow[],
): boolean {
  const coversDate = (w: AvailabilityWindow) =>
    w.tanggalMulai <= tanggal && tanggal <= w.tanggalSelesai;
  // A "Berhalangan" entry overlapping the slot always blocks it, even if a
  // "Tersedia" entry also covers it (e.g. legacy data).
  const blocked = windows.some(
    (w) =>
      !w.status &&
      coversDate(w) &&
      w.waktuMulai < waktuSelesai &&
      waktuMulai < w.waktuSelesai,
  );
  if (blocked) return false;
  return windows.some(
    (w) =>
      w.status &&
      coversDate(w) &&
      w.waktuMulai <= waktuMulai &&
      waktuSelesai <= w.waktuSelesai,
  );
}
