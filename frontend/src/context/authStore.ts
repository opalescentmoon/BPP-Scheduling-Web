import { createContext, useContext } from 'react'
import type {
  LoginPayload,
  RegisterPayload,
  Role,
  User,
} from '../types/scheduling'

export const ROLE_HOME_ROUTES: Record<Role, string> = {
  ADMIN: '/dashboard',
  STAFF: '/staff',
  OWNER: '/owner',
}

export function getDefaultRouteForRole(role: Role): string {
  return ROLE_HOME_ROUTES[role]
}

const ADMIN_ROUTE_PREFIXES = [
  '/dashboard',
  '/schedules',
  '/schedule',
  '/availability',
  '/history',
  '/user-data',
  '/settings',
  '/guide',
]

export function canRoleAccessPath(role: Role, pathname: string): boolean {
  if (role === 'ADMIN') {
    return ADMIN_ROUTE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  }
  if (role === 'STAFF') {
    return pathname === '/staff' || pathname.startsWith('/staff/')
  }
  if (role === 'OWNER') {
    return pathname === '/owner' || pathname.startsWith('/owner/')
  }
  return false
}

export interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  isLoggingIn: boolean
  isRegistering: boolean
  isLoggingOut: boolean
  hasRole: (...roles: Role[]) => boolean
  login: (payload: LoginPayload) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<User | null>
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return ctx
}
