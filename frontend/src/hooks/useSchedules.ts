import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuth } from '../context/authStore'
import {
  createSchedule,
  deleteSchedule,
  fetchClients,
  fetchProfessions,
  fetchRooms,
  fetchScheduleHistory,
  fetchSchedules,
  fetchServices,
  updateSchedule,
  updateScheduleStatus,
} from '../services/scheduleApi'
import type {
  Client,
  Profession,
  Room,
  ScheduleHistoryQueryParams,
  ScheduleHistoryResponse,
  SchedulePayload,
  ScheduleStatus,
  ScheduleWithRelations,
  Service,
} from '../types/scheduling'
import { Role } from '../types/scheduling'

/** Background refresh while a schedule view is open, so nobody books against stale data. */
export const SCHEDULE_POLL_INTERVAL_MS = 30_000
const LOOKUP_STALE_MS = 5 * 60_000

export const scheduleQueryKeys = {
  all: ['schedules'] as const,
  list: (userId: number | undefined, status?: ScheduleStatus) =>
    status
      ? (['schedules', 'list', userId ?? 'guest', status] as const)
      : (['schedules', 'list', userId ?? 'guest'] as const),
  historyAll: ['schedules', 'history'] as const,
  history: (
    userId: number | undefined,
    params: ScheduleHistoryQueryParams,
  ) => ['schedules', 'history', userId ?? 'guest', params] as const,
  lookups: ['schedule-lookups'] as const,
  rooms: ['schedule-lookups', 'rooms'] as const,
  services: ['schedule-lookups', 'services'] as const,
  professions: ['schedule-lookups', 'professions'] as const,
  professionsAll: ['schedule-lookups', 'professions', 'all'] as const,
  clients: ['schedule-lookups', 'clients'] as const,
}

/**
 * Schedules visible to the signed-in user (the API already narrows STAFF to
 * their own). Polls every 30 s while the tab is visible and refetches when the
 * window regains focus.
 */
export function useSchedulesQuery(options?: { status?: ScheduleStatus }) {
  const { user, isAuthenticated } = useAuth()
  const status = options?.status
  return useQuery<ScheduleWithRelations[]>({
    queryKey: scheduleQueryKeys.list(user?.id, status),
    queryFn: () => fetchSchedules(status ? { status } : {}),
    enabled: isAuthenticated,
    staleTime: 10_000,
    refetchInterval: SCHEDULE_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
}

/**
 * Session history (sessions with terminal status `COMPLETED`/`CANCELLED`/`NO_SHOW`
 * OR `waktuSelesai < now`, WIB), sorted newest first with server-side RBAC
 * enforcement, filtering, and pagination.
 */
export function useScheduleHistoryQuery(
  params: ScheduleHistoryQueryParams,
) {
  const { user, isAuthenticated } = useAuth()
  return useQuery<ScheduleHistoryResponse>({
    queryKey: scheduleQueryKeys.history(user?.id, params),
    queryFn: () => fetchScheduleHistory(params),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
}

export function useScheduleLookups() {
  const { user, isAuthenticated } = useAuth()
  const isAdmin = user?.role === Role.ADMIN
  const common = { enabled: isAuthenticated, staleTime: LOOKUP_STALE_MS }

  const rooms = useQuery<Room[]>({
    ...common,
    queryKey: scheduleQueryKeys.rooms,
    queryFn: fetchRooms,
  })
  const services = useQuery<Service[]>({
    ...common,
    queryKey: scheduleQueryKeys.services,
    queryFn: fetchServices,
  })
  const professions = useQuery<Profession[]>({
    ...common,
    queryKey: scheduleQueryKeys.professions,
    queryFn: () => fetchProfessions(),
  })
  const clients = useQuery<Client[]>({
    ...common,
    enabled: isAuthenticated && isAdmin,
    queryKey: scheduleQueryKeys.clients,
    queryFn: fetchClients,
  })

  return {
    rooms: rooms.data ?? [],
    services: services.data ?? [],
    professions: professions.data ?? [],
    clients: clients.data ?? [],
    isLoading:
      rooms.isPending ||
      services.isPending ||
      professions.isPending ||
      (isAdmin && clients.isPending),
    error: rooms.error ?? services.error ?? professions.error ?? null,
  }
}

/** All professions including inactive accounts, for filtering historical sessions. */
export function useHistoryProfessionsQuery(enabled = true) {
  const { isAuthenticated } = useAuth()
  return useQuery<Profession[]>({
    queryKey: scheduleQueryKeys.professionsAll,
    queryFn: () => fetchProfessions({ includeInactive: true }),
    enabled: isAuthenticated && enabled,
    staleTime: LOOKUP_STALE_MS,
  })
}

/**
 * Every mutation refetches the schedule list when it settles, on failure too:
 * a 409 means our copy was stale, so the calendar should show what blocked it.
 */
function useInvalidateSchedules() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.clients }),
      queryClient.invalidateQueries({ queryKey: ['schedule-logs'] }),
    ])
}

export function useCreateScheduleMutation() {
  const invalidate = useInvalidateSchedules()
  return useMutation<ScheduleWithRelations, Error, SchedulePayload>({
    mutationFn: createSchedule,
    onSettled: invalidate,
  })
}

export function useUpdateScheduleMutation() {
  const invalidate = useInvalidateSchedules()
  return useMutation<
    ScheduleWithRelations,
    Error,
    { id: number; payload: Partial<SchedulePayload> }
  >({
    mutationFn: ({ id, payload }) => updateSchedule(id, payload),
    onSettled: invalidate,
  })
}

export function useUpdateScheduleStatusMutation() {
  const invalidate = useInvalidateSchedules()
  return useMutation<
    ScheduleWithRelations,
    Error,
    { id: number; status: ScheduleStatus }
  >({
    mutationFn: ({ id, status }) => updateScheduleStatus(id, status),
    onSettled: invalidate,
  })
}

export function useDeleteScheduleMutation() {
  const invalidate = useInvalidateSchedules()
  return useMutation<void, Error, number>({
    mutationFn: deleteSchedule,
    onSettled: invalidate,
  })
}
