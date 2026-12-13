import type {
  ScheduleChangeSnapshot,
  UpdateEmailPayload,
  UpdatePasswordPayload,
  UpdateProfilePayload,
  User,
} from '../types/scheduling'
import { apiClient } from './apiClient'
import { formatIndonesianFullDate, formatShortDate } from './schedulingService'

export const USER_ENDPOINTS = {
  me: '/me',
  profile: '/users/me/profile',
  email: '/users/me/email',
  password: '/users/me/password',
} as const

/**
 * Fetches the authenticated user's profile from the existing GET /me endpoint.
 */
export async function fetchUserProfile(): Promise<User> {
  const { data } = await apiClient.get<User>(USER_ENDPOINTS.me)
  return data
}

/** Updates nama / username (no current password required). */
export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<User> {
  const { data } = await apiClient.patch<{ user: User }>(
    USER_ENDPOINTS.profile,
    { nama: payload.nama.trim(), username: payload.username.trim() },
  )
  return data.user
}

/** Changes email; verified with the current password. */
export async function updateEmail(payload: UpdateEmailPayload): Promise<User> {
  const { data } = await apiClient.patch<{ user: User }>(USER_ENDPOINTS.email, {
    email: payload.email.trim().toLowerCase(),
    currentPassword: payload.currentPassword,
  })
  return data.user
}

/** Changes password; verified with the current password. */
export async function updatePassword(
  payload: UpdatePasswordPayload,
): Promise<void> {
  await apiClient.patch(USER_ENDPOINTS.password, payload)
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
        status:
          typeof obj.status === 'string' || typeof obj.status === 'boolean'
            ? (obj.status as ScheduleChangeSnapshot['status'])
            : undefined,
        statusBefore:
          typeof obj.statusBefore === 'string'
            ? (obj.statusBefore as ScheduleChangeSnapshot['statusBefore'])
            : undefined,
        statusAfter:
          typeof obj.statusAfter === 'string'
            ? (obj.statusAfter as ScheduleChangeSnapshot['statusAfter'])
            : undefined,
        source: typeof obj.source === 'string' ? obj.source : undefined,
        actorType:
          obj.actorType === 'SYSTEM' || obj.actorType === 'USER'
            ? obj.actorType
            : undefined,
        actorRole: typeof obj.actorRole === 'string' ? obj.actorRole : undefined,
        reason: typeof obj.reason === 'string' ? obj.reason : undefined,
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

