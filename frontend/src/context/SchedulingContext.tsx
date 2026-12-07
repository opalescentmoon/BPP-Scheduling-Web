import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useScheduleLookups, useSchedulesQuery } from '../hooks/useSchedules'
import { INITIAL_AVAILABILITIES } from '../services/schedulingService'
import type {
  Availability,
  RegisterPayload,
  ScheduleWithRelations,
  User,
} from '../types/scheduling'
import { useAuth } from './authStore'
import { SchedulingContext } from './schedulingStore'

export function SchedulingProvider({ children }: { children: ReactNode }) {
  const {
    user: currentUser,
    isLoading: isAuthLoading,
    login: authLogin,
    register: authRegister,
    logout: authLogout,
  } = useAuth()
  const [darkMode, setDarkMode] = useState(false)

  // Availability is not wired to the API yet; it keeps its mock data for now.
  const [availabilities] = useState<Availability[]>(INITIAL_AVAILABILITIES)
  const [lastCancelledSchedule, setLastCancelledSchedule] =
    useState<ScheduleWithRelations | null>(null)

  const schedulesQuery = useSchedulesQuery()
  const { clients, professions, rooms, services } = useScheduleLookups()

  // checks dark mode
  useEffect(() => {
    const root = document.documentElement
    if (darkMode) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [darkMode])

  const schedules = useMemo<ScheduleWithRelations[]>(
    () =>
      [...(schedulesQuery.data ?? [])].sort((a, b) =>
        `${a.tanggal}T${a.waktuMulai}`.localeCompare(
          `${b.tanggal}T${b.waktuMulai}`,
        ),
      ),
    [schedulesQuery.data],
  )

  const upcomingSchedule = useMemo<ScheduleWithRelations | null>(
    () => schedules.find((s) => !s.status) ?? null,
    [schedules],
  )

  const lastCompletedSchedule = useMemo<ScheduleWithRelations | null>(() => {
    const completed = schedules.filter((s) => s.status)
    return completed.length > 0 ? completed[completed.length - 1] : null
  }, [schedules])

  const login = useCallback(
    async (username: string, password: string): Promise<User> => {
      return authLogin({ username, password })
    },
    [authLogin],
  )

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      return authRegister(payload)
    },
    [authRegister],
  )

  const logout = useCallback(async (): Promise<void> => {
    await authLogout()
  }, [authLogout])

  const getScheduleById = useCallback(
    (id: number) => schedules.find((s) => s.id === id),
    [schedules],
  )

  return (
    <SchedulingContext.Provider
      value={{
        currentUser,
        isAuthLoading,
        darkMode,
        clients,
        professions,
        availabilities,
        rooms,
        services,
        schedules,
        isSchedulesLoading: schedulesQuery.isPending,
        schedulesError: schedulesQuery.error,
        refetchSchedules: () => void schedulesQuery.refetch(),
        upcomingSchedule,
        lastCompletedSchedule,
        lastCancelledSchedule,
        rememberCancelledSchedule: setLastCancelledSchedule,
        login,
        register,
        logout,
        setDarkMode,
        getScheduleById,
      }}
    >
      {children}
    </SchedulingContext.Provider>
  )
}
