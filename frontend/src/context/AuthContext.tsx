import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  authQueryKeys,
  useCurrentUserQuery,
  useSignInMutation,
  useSignOutMutation,
  useSignUpMutation,
} from '../hooks/useAuthData'
import { subscribeUnauthorized } from '../services/apiClient'
import type {
  LoginPayload,
  RegisterPayload,
  Role,
  User,
} from '../types/scheduling'
import { AuthContext } from './authStore'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const meQuery = useCurrentUserQuery()
  const signInMutation = useSignInMutation()
  const signUpMutation = useSignUpMutation()
  const signOutMutation = useSignOutMutation()

  useEffect(() => {
    return subscribeUnauthorized(() => {
      queryClient.setQueryData(authQueryKeys.me, null)
    })
  }, [queryClient])

  const user = meQuery.data ?? null

  const login = useCallback(
    async (payload: LoginPayload): Promise<User> => {
      const response = await signInMutation.mutateAsync(payload)
      return response.user
    },
    [signInMutation],
  )

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      const response = await signUpMutation.mutateAsync(payload)
      return response.user
    },
    [signUpMutation],
  )

  const logout = useCallback(async (): Promise<void> => {
    try {
      await signOutMutation.mutateAsync()
    } catch {
      // Local auth state and stored token are already cleared in signOut/onSettled.
    }
  }, [signOutMutation])

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const result = await meQuery.refetch()
    return result.data ?? null
  }, [meQuery])

  const hasRole = useCallback(
    (...roles: Role[]): boolean => {
      if (!user) return false
      return roles.includes(user.role)
    },
    [user],
  )

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading: meQuery.isPending,
      isLoggingIn: signInMutation.isPending,
      isRegistering: signUpMutation.isPending,
      isLoggingOut: signOutMutation.isPending,
      hasRole,
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      meQuery.isPending,
      signInMutation.isPending,
      signUpMutation.isPending,
      signOutMutation.isPending,
      hasRole,
      login,
      register,
      logout,
      refreshUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
