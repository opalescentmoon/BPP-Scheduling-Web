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

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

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
