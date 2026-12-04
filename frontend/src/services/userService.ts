import type {
  ScheduleChangeSnapshot,
  User,
} from '../types/scheduling'
import { apiClient } from './apiClient'
import { formatIndonesianFullDate, formatShortDate } from './schedulingService'

export const USER_ENDPOINTS = {
  me: '/me',
} as const

/**
 * Fetches the authenticated user's profile from the existing GET /me endpoint.
 */
export async function fetchUserProfile(): Promise<User> {
  const { data } = await apiClient.get<User>(USER_ENDPOINTS.me)
  return data
}

/**
 * Safely parses `dataSebelum` / `dataSesudah` from a ScheduleLog entry
 * (supports either an already-structured snapshot object or JSON text from Prisma `Logs`).
 */
export function parseScheduleSnapshot(
  raw: string | ScheduleChangeSnapshot,
): ScheduleChangeSnapshot | null {
  if (typeof raw !== 'string') {
    return raw
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>
      return {
        tanggal: typeof obj.tanggal === 'string' ? obj.tanggal : '-',
        waktuMulai: typeof obj.waktuMulai === 'string' ? obj.waktuMulai : '-',
        waktuSelesai:
          typeof obj.waktuSelesai === 'string' ? obj.waktuSelesai : '-',
        ruangan: typeof obj.ruangan === 'string' ? obj.ruangan : '-',
      }
    }
  } catch {
    // Plain text fallback handled by caller
  }
  return null
}

/**
 * Formats a date range in concise Indonesian style (e.g., "Selasa, 9 Januari 2027" or "9 Jan - 13 Jan 2027").
 */
export function formatDateRangeLabel(
  startIso: string | null,
  endIso: string | null,
  emptyLabel = 'Semua Jadwal Aktif',
): string {
  if (!startIso) return emptyLabel
  if (!endIso || endIso === startIso) {
    return formatIndonesianFullDate(startIso)
  }
  return `${formatShortDate(startIso, false)} - ${formatShortDate(endIso, true)}`
}
