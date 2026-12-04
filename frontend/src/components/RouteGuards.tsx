import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getDefaultRouteForRole, useAuth } from '../context/authStore'
import type { Role } from '../types/scheduling'
import { MobileShell } from './MobileShell'

function AuthLoadingScreen() {
  return (
    <MobileShell bgWhite>
      <div className="flex-1 flex items-center justify-center px-6">
        <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
          Memeriksa sesi...
        </p>
      </div>
    </MobileShell>
  )
}

interface RequireAuthProps {
  allowedRoles?: Role[]
}

export function RequireAuth({ allowedRoles }: RequireAuthProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <AuthLoadingScreen />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />
  }

  return <Outlet />
}

export function GuestOnly() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <AuthLoadingScreen />
  }

  if (user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />
  }

  return <Outlet />
}

export function RoleHomeRedirect() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <AuthLoadingScreen />
  }

  if (user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />
  }

  return <Navigate to="/login" replace />
}
