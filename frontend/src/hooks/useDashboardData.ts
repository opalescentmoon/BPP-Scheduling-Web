import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useAuth } from '../context/authStore'
import { fetchUserProfile } from '../services/userService'
import type {
  AvailabilityFormInput,
  ScheduleLog,
  ScheduleWithRelations,
  StaffAvailabilityEntry,
  User,
} from '../types/scheduling'

export const dashboardQueryKeys = {
  profile: ['user', 'me'] as const,
  staffAvailabilities: (userId: number | undefined) =>
    ['staff', 'availabilities', userId ?? 'guest'] as const,
}

/**
 * Queries the existing GET /me endpoint via Phase 2 apiClient.
 * Falls back smoothly to the AuthContext user when already cached.
 */
export function useUserProfileQuery() {
  const { isAuthenticated, user } = useAuth()

  const query = useQuery<User>({
    queryKey: dashboardQueryKeys.profile,
    queryFn: fetchUserProfile,
    enabled: isAuthenticated,
    initialData: user ?? undefined,
    staleTime: 2 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  return {
    profile: query.data ?? user,
    isLoading: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}

/**
 * Returns typed read-only schedule view state for Staff/Owner views.
 * Note: Scheduling backend endpoints are not implemented yet, so no unimplemented
 * endpoints are called; views show loading while profile syncs and clean empty states.
 */
export function useRoleSchedulesState() {
  const { profile, isLoading, isError, error, refetch } = useUserProfileQuery()
  const schedules: ScheduleWithRelations[] = []

  return {
    profile,
    schedules,
    isLoading,
    isError,
    error,
    refetch,
  }
}

/**
 * Returns typed read-only schedule change log state for Owner views.
 * Note: Audit log backend endpoints are not implemented yet, so no unimplemented
 * endpoints are called; views show loading while profile syncs and clean empty states.
 */
export function useOwnerChangeLogsState() {
  const { profile, isLoading, isError, error, refetch } = useUserProfileQuery()
  const logs: ScheduleLog[] = []

  return {
    profile,
    logs,
    isLoading,
    isError,
    error,
    refetch,
  }
}

/**
 * Manages Staff's own service availability entries in client query cache until
 * the backend availability endpoints are created. Cleared automatically on sign-out.
 */
export function useStaffAvailabilitiesState() {
  const queryClient = useQueryClient()
  const { profile, isLoading, isError, error, refetch } = useUserProfileQuery()
  const queryKey = dashboardQueryKeys.staffAvailabilities(profile?.id)

  const availabilitiesQuery = useQuery<StaffAvailabilityEntry[]>({
    queryKey,
    queryFn: () => [],
    enabled: false,
    initialData: [],
  })

  const availabilities = availabilitiesQuery.data ?? []

  const saveAvailability = useCallback(
    (input: AvailabilityFormInput): StaffAvailabilityEntry => {
      const current =
        queryClient.getQueryData<StaffAvailabilityEntry[]>(queryKey) ?? []
      const nextId =
        current.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1
      const entry: StaffAvailabilityEntry = {
        id: nextId,
        tanggalMulai: input.tanggalMulai,
        tanggalSelesai: input.tanggalSelesai,
        waktuMulai: input.waktuMulai,
        waktuSelesai: input.waktuSelesai,
        status: input.status,
        keterangan: input.keterangan.trim(),
      }
      queryClient.setQueryData<StaffAvailabilityEntry[]>(queryKey, [
        entry,
        ...current,
      ])
      return entry
    },
    [queryClient, queryKey],
  )

  const removeAvailability = useCallback(
    (id: number) => {
      const current =
        queryClient.getQueryData<StaffAvailabilityEntry[]>(queryKey) ?? []
      queryClient.setQueryData<StaffAvailabilityEntry[]>(
        queryKey,
        current.filter((item) => item.id !== id),
      )
    },
    [queryClient, queryKey],
  )

  return {
    profile,
    availabilities,
    isLoading,
    isError,
    error,
    refetch,
    saveAvailability,
    removeAvailability,
  }
}
