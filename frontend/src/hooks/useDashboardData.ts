import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useAuth } from '../context/authStore'
import {
  createAvailability,
  deleteAvailability,
  fetchAllAvailabilities,
  fetchMyAvailabilities,
  fetchScheduleLogs,
  updateAvailability,
} from '../services/availabilityApi'
import { fetchUserProfile } from '../services/userService'
import { useSchedulesQuery } from './useSchedules'
import { Role } from '../types/scheduling'
import type {
  AllAvailabilitiesQueryParams,
  Availability,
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
  allAvailabilities: (
    userId: number | undefined,
    params: AllAvailabilitiesQueryParams,
  ) => ['availabilities', 'all', userId ?? 'guest', params] as const,
  scheduleLogs: (userId: number | undefined) =>
    ['schedule-logs', userId ?? 'guest'] as const,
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
 * Read-only active schedule view state for Staff/Owner views, from
 * GET /schedules?status=SCHEDULED. The API returns every active schedule to
 * OWNER and only their own to STAFF; the query polls and refetches on focus
 * (see useSchedulesQuery).
 */
export function useRoleSchedulesState() {
  const { profile } = useUserProfileQuery()
  const query = useSchedulesQuery({ status: 'SCHEDULED' })
  const schedules = useMemo<ScheduleWithRelations[]>(
    () => query.data ?? [],
    [query.data],
  )

  return {
    profile,
    schedules,
    isLoading: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}

/**
 * Schedule change logs from GET /schedule-logs. The API returns every log to
 * Owner/Admin and only the signed-in staff's own logs to Staff.
 */
export function useOwnerChangeLogsState() {
  const { profile, isLoading: isProfileLoading } = useUserProfileQuery()
  const query = useQuery<ScheduleLog[]>({
    queryKey: dashboardQueryKeys.scheduleLogs(profile?.id),
    queryFn: fetchScheduleLogs,
    enabled: Boolean(profile),
    refetchOnWindowFocus: true,
  })

  return {
    profile,
    logs: query.data ?? [],
    isLoading: isProfileLoading || query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}

/**
 * The signed-in staff's own availability entries, backed by /availabilities.
 * `saveAvailability` / `removeAvailability` return promises so the page can
 * show API errors (e.g. 409 overlap).
 */
export function useStaffAvailabilitiesState() {
  const queryClient = useQueryClient()
  const { profile, isLoading: isProfileLoading } = useUserProfileQuery()
  const queryKey = dashboardQueryKeys.staffAvailabilities(profile?.id)

  const availabilitiesQuery = useQuery<StaffAvailabilityEntry[]>({
    queryKey,
    queryFn: fetchMyAvailabilities,
    enabled: Boolean(profile),
  })

  const saveMutation = useMutation({
    mutationFn: (input: AvailabilityFormInput) => createAvailability(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: number; input: AvailabilityFormInput }) =>
      updateAvailability(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  const removeMutation = useMutation({
    mutationFn: (id: number) => deleteAvailability(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  const { mutateAsync: saveAvailability } = saveMutation
  const { mutateAsync: editAvailability } = updateMutation
  const { mutateAsync: removeAvailability } = removeMutation

  return {
    profile,
    availabilities: availabilitiesQuery.data ?? [],
    isLoading: isProfileLoading || availabilitiesQuery.isPending,
    isError: availabilitiesQuery.isError,
    error: availabilitiesQuery.error,
    refetch: availabilitiesQuery.refetch,
    saveAvailability,
    updateAvailability: editAvailability,
    removeAvailability,
    isSaving: saveMutation.isPending,
    isUpdating: updateMutation.isPending,
    isRemoving: removeMutation.isPending,
  }
}

/**
 * Read-only list of all staff availabilities for Admin/Owner,
 * filtered by staff, profession role, and date range via GET /availabilities/all.
 */
export function useAllAvailabilitiesQuery(params: AllAvailabilitiesQueryParams) {
  const { user } = useAuth()
  const canRead = user?.role === Role.ADMIN || user?.role === Role.OWNER

  const query = useQuery<Availability[]>({
    queryKey: dashboardQueryKeys.allAvailabilities(user?.id, params),
    queryFn: () => fetchAllAvailabilities(params),
    enabled: canRead,
    refetchOnWindowFocus: true,
  })

  return {
    availabilities: query.data ?? [],
    isLoading: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}