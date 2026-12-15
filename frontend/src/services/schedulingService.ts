import type { Availability, Role } from '../types/scheduling'
import {
  BIDANG_KEAHLIAN_LABELS,
  JENIS_PROFESI_LABELS,
} from '../constants/professionLabels'
import { API_BASE_URL } from './apiClient'

export { API_BASE_URL }

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin BPP Consultant',
  OWNER: 'Owner BPP Consultant',
  STAFF: 'Staff BPP Consultant',
}

export const PROFESI_LABELS = JENIS_PROFESI_LABELS
export const KEAHLIAN_LABELS = BIDANG_KEAHLIAN_LABELS


const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
]

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

export function formatIndonesianFullDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dateObj = new Date(y, m - 1, d)
  const dayName = INDONESIAN_DAYS[dateObj.getDay()]
  const monthName = INDONESIAN_MONTHS[m - 1]
  return `${dayName}, ${d} ${monthName} ${y}`
}

export function formatShortDate(isoDate: string, includeYear = false): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const monthShort = INDONESIAN_SHORT_MONTHS[m - 1]
  return includeYear ? `${d} ${monthShort} ${y}` : `${d} ${monthShort}`
}

export function formatTimeRangeWIB(start: string, end: string): string {
  return `${start} WIB - ${end} WIB`
}


// Clinic dates are always WIB (Asia/Jakarta), whatever the browser's timezone.
const JAKARTA_DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Today's date in WIB as YYYY-MM-DD. */
export function todayInJakarta(now: Date = new Date()): string {
  return JAKARTA_DATE_FORMAT.format(now)
}

/** The first date that can be booked (tomorrow, WIB) as YYYY-MM-DD. */
export function firstBookableDate(now: Date = new Date()): string {
  const [y, m, d] = todayInJakarta(now).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

/** Schedules on or before today (WIB) can no longer be edited or cancelled. */
export function isScheduleLocked(tanggal: string, now: Date = new Date()): boolean {
  return tanggal <= todayInJakarta(now)
}

export const OPERATIONAL_START_TIME = '09:00'
export const OPERATIONAL_END_TIME = '16:00'
export const OPERATIONAL_SCHEDULE_MESSAGE =
  'Jadwal layanan hanya dapat disimpan pada hari operasional biro (Senin–Sabtu, pukul 09.00–16.00 WIB).'

const JAKARTA_WEEKDAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  weekday: 'short',
})

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

/** Day of week in WIB (`0` = Minggu, `1` = Senin, ..., `6` = Sabtu), or `-1` if invalid. */
export function getJakartaDayOfWeek(isoDate: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return -1
  const instant = new Date(`${isoDate}T00:00:00+07:00`)
  if (Number.isNaN(instant.getTime())) return -1
  return WEEKDAY_INDEX[JAKARTA_WEEKDAY_FORMAT.format(instant)] ?? -1
}

/** True when `isoDate` falls on a bureau operational day (Senin–Sabtu, WIB). */
export function isOperationalDayInJakarta(isoDate: string): boolean {
  const day = getJakartaDayOfWeek(isoDate)
  return day >= 1 && day <= 6
}

/** True when `[waktuMulai, waktuSelesai]` (HH:mm WIB) lies within 09:00–16:00 WIB. */
export function isWithinOperationalHours(
  waktuMulai: string,
  waktuSelesai: string,
): boolean {
  if (!waktuMulai || !waktuSelesai) return false
  return (
    waktuMulai >= OPERATIONAL_START_TIME &&
    waktuSelesai <= OPERATIONAL_END_TIME &&
    waktuSelesai > waktuMulai
  )
}

export interface AvailabilityWindowSlot {
  waktuMulai: string
  waktuSelesai: string
}

function coversDate(a: Availability, tanggal: string): boolean {
  return (a.tanggalMulai ?? a.tanggal) <= tanggal &&
    tanggal <= (a.tanggalSelesai ?? a.tanggal)
}

/**
 * "Tersedia" windows (HH:mm WIB) of one psikolog/terapis on `tanggal`, earliest first.
 * Times are time-of-day: a multi-day entry applies its hours to every day of its range.
 * A window that overlaps a "Berhalangan" entry on that date is left out.
 */
export function getAvailableWindows(
  availabilities: Availability[],
  professionId: number,
  tanggal: string,
): AvailabilityWindowSlot[] {
  if (!professionId || !tanggal) return []
  const forDay = availabilities.filter(
    (a) => a.professionId === professionId && coversDate(a, tanggal),
  )
  const blocked = forDay.filter((a) => !a.status)
  return forDay
    .filter(
      (a) =>
        a.status &&
        !blocked.some(
          (b) =>
            b.waktuMulai < a.waktuSelesai && a.waktuMulai < b.waktuSelesai,
        ),
    )
    .map((a) => ({ waktuMulai: a.waktuMulai, waktuSelesai: a.waktuSelesai }))
    .sort((a, b) => a.waktuMulai.localeCompare(b.waktuMulai))
}

/** True when the professional marked themselves "Berhalangan" at any time on `tanggal`. */
export function hasUnavailableEntry(
  availabilities: Availability[],
  professionId: number,
  tanggal: string,
): boolean {
  return availabilities.some(
    (a) =>
      !a.status && a.professionId === professionId && coversDate(a, tanggal),
  )
}

/** True when `[waktuMulai, waktuSelesai]` fits entirely inside one of the windows. */
export function isWithinAvailableWindows(
  windows: AvailabilityWindowSlot[],
  waktuMulai: string,
  waktuSelesai: string,
): boolean {
  return windows.some(
    (w) => w.waktuMulai <= waktuMulai && waktuSelesai <= w.waktuSelesai,
  )
}
