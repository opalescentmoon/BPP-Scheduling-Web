import axios from 'axios'

const DEFAULT_API_URL = 'http://localhost:3001'

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/+$/, '')

const ACCESS_TOKEN_STORAGE_KEY = 'bpp_access_token'

type UnauthorizedListener = () => void
const unauthorizedListeners = new Set<UnauthorizedListener>()

export function getStoredAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredAccessToken(token: string): void {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token)
  } catch {
    // Ignore storage quota / privacy mode errors; HttpOnly cookie still works.
  }
}

export function clearStoredAccessToken(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY)
  } catch {
    // Ignore storage access errors.
  }
}

export function subscribeUnauthorized(
  listener: UnauthorizedListener,
): () => void {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

function notifyUnauthorized(): void {
  for (const listener of unauthorizedListeners) {
    listener()
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getStoredAccessToken()
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

const AUTH_CREDENTIAL_ENDPOINTS = ['/auth/sign-in', '/auth/sign-up', '/auth/me']

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const requestUrl = error.config?.url ?? ''
      const isAuthEndpoint = AUTH_CREDENTIAL_ENDPOINTS.some((path) =>
        requestUrl.endsWith(path),
      )
      if (!isAuthEndpoint) {
        clearStoredAccessToken()
        notifyUnauthorized()
      }
    }
    return Promise.reject(error)
  },
)

interface ApiErrorBody {
  message?: string | string[]
  error?: string
}

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Terjadi kesalahan. Silakan coba lagi.',
): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const rawMessage = error.response?.data?.message
    if (Array.isArray(rawMessage) && rawMessage.length > 0) {
      return rawMessage.join(', ')
    }
    if (typeof rawMessage === 'string' && rawMessage.trim()) {
      return rawMessage
    }
    if (!error.response) {
      return 'Tidak dapat terhubung ke server. Pastikan backend aktif.'
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}
