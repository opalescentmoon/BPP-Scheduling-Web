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


// mockup data for the availability page until it is wired to /availabilities
export const INITIAL_AVAILABILITIES: Availability[] = [
  {
    id: 1,
    professionId: 1,
    tanggal: '2027-01-09',
    waktuMulai: '08:00',
    waktuSelesai: '16:00',
    status: true,
    keterangan: 'Tersedia dari hari Selasa s/d Jumat (08:00 - 16:00 WIB)',
  },
  {
    id: 2,
    professionId: 2,
    tanggal: '2027-01-10',
    waktuMulai: '10:00',
    waktuSelesai: '17:00',
    status: true,
    keterangan: 'Tersedia dari jam 10:00 - 17:00 WIB',
  },
  {
    id: 3,
    professionId: 3,
    tanggal: '2027-01-10',
    waktuMulai: '09:00',
    waktuSelesai: '15:00',
    status: false,
    keterangan: 'Izin karena menghadiri seminar psikologi pendidikan',
  },
  {
    id: 4,
    professionId: 4,
    tanggal: '2027-01-11',
    waktuMulai: '09:00',
    waktuSelesai: '15:00',
    status: true,
    keterangan: 'Tersedia sesi terapi pagi & siang (09:00 - 15:00 WIB)',
  },
]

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
