import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchCurrentUser,
  signIn,
  signOut,
  signUp,
} from '../services/authService'
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
} from '../types/scheduling'

export const authQueryKeys = {
  all: ['auth'] as const,
  me: ['auth', 'me'] as const,
}

export function useCurrentUserQuery() {
  return useQuery<User | null>({
    queryKey: authQueryKeys.me,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  })
}

export function useSignInMutation() {
  const queryClient = useQueryClient()

  return useMutation<AuthResponse, Error, LoginPayload>({
    mutationFn: signIn,
    onSuccess: (data) => {
      queryClient.setQueryData(authQueryKeys.me, data.user)
    },
  })
}

export function useSignUpMutation() {
  const queryClient = useQueryClient()

  return useMutation<AuthResponse, Error, RegisterPayload>({
    mutationFn: signUp,
    onSuccess: (data) => {
      queryClient.setQueryData(authQueryKeys.me, data.user)
    },
  })
}

export function useSignOutMutation() {
  const queryClient = useQueryClient()

  return useMutation<void, Error, void>({
    mutationFn: signOut,
    onSettled: () => {
      queryClient.setQueryData(authQueryKeys.me, null)
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      })
    },
  })
}
