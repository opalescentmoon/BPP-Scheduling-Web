import axios from 'axios'
import type { UpdateStaffPayload } from '../types/scheduling'
import { apiClient } from './apiClient'

const SUDO_STORAGE_KEY = 'bpp_admin_sudo_session'
export const SUDO_TOKEN_HEADER = 'X-Sudo-Token'
export const SUDO_REQUIRED_CODE = 'SUDO_REQUIRED'

export const SENSITIVE_STAFF_FIELDS = [
  'username',
  'email',
  'nik',
  'isActive',
] as const
export type SensitiveStaffField = (typeof SENSITIVE_STAFF_FIELDS)[number]

export const SENSITIVE_FIELD_LABELS: Record<string, string> = {
  username: 'Username',
  email: 'Email Login',
  nik: 'NIK',
  role: 'Role / Hak Akses',
  isActive: 'Status Aktif',
  anonymize: 'Anonimisasi Data Pribadi',
}

export interface SudoSessionResponse {
  sudoToken: string
  verifiedAt: string
  expiresAt: string
  expiresInSeconds: number
}

export interface StoredSudoSession {
  userId: number
  sudoToken: string
  expiresAtMs: number
}

export function clearStoredSudoSession(): void {
  try {
    window.sessionStorage.removeItem(SUDO_STORAGE_KEY)
  } catch {
    // Ignore storage access errors.
  }
}

export function getStoredSudoSession(
  expectedUserId?: number,
): StoredSudoSession | null {
  try {
    const raw = window.sessionStorage.getItem(SUDO_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSudoSession>
    if (
      typeof parsed.userId !== 'number' ||
      typeof parsed.sudoToken !== 'string' ||
      !parsed.sudoToken ||
      typeof parsed.expiresAtMs !== 'number'
    ) {
      clearStoredSudoSession()
      return null
    }
    if (
      expectedUserId !== undefined &&
      parsed.userId !== expectedUserId
    ) {
      clearStoredSudoSession()
      return null
    }
    if (parsed.expiresAtMs <= Date.now()) {
      clearStoredSudoSession()
      return null
    }
    return {
      userId: parsed.userId,
      sudoToken: parsed.sudoToken,
      expiresAtMs: parsed.expiresAtMs,
    }
  } catch {
    clearStoredSudoSession()
    return null
  }
}

export function setStoredSudoSession(
  userId: number,
  response: SudoSessionResponse,
): StoredSudoSession {
  const parsedExpiry = Date.parse(response.expiresAt)
  const expiresAtMs = Number.isFinite(parsedExpiry)
    ? parsedExpiry
    : Date.now() + response.expiresInSeconds * 1000

  const session: StoredSudoSession = {
    userId,
    sudoToken: response.sudoToken,
    expiresAtMs,
  }
  try {
    window.sessionStorage.setItem(SUDO_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Ignore storage quota/privacy errors; HttpOnly sudo_token cookie still applies.
  }
  return session
}

export function isSudoSessionActive(expectedUserId?: number): boolean {
  return getStoredSudoSession(expectedUserId) !== null
}

export function getActiveSudoToken(expectedUserId?: number): string | null {
  return getStoredSudoSession(expectedUserId)?.sudoToken ?? null
}

export async function verifyAdminSudo(
  password: string,
  userId: number,
): Promise<StoredSudoSession> {
  const { data } = await apiClient.post<SudoSessionResponse>(
    '/auth/verify-sudo',
    { password },
  )
  return setStoredSudoSession(userId, data)
}

export function getSensitiveFieldsInUpdatePayload(
  payload: UpdateStaffPayload,
): SensitiveStaffField[] {
  return SENSITIVE_STAFF_FIELDS.filter(
    (field) =>
      Object.prototype.hasOwnProperty.call(payload, field) &&
      payload[field] !== undefined,
  )
}

interface SudoErrorBody {
  code?: string
  sensitiveFields?: string[]
}

export function isSudoRequiredError(error: unknown): boolean {
  if (!axios.isAxiosError<SudoErrorBody>(error)) {
    return false
  }
  return (
    error.response?.status === 403 &&
    error.response?.data?.code === SUDO_REQUIRED_CODE
  )
}
