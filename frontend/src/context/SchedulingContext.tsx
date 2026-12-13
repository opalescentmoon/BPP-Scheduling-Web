import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useScheduleLookups, useSchedulesQuery } from '../hooks/useSchedules'
import { fetchAllAvailabilities } from '../services/availabilityApi'
import { Role } from '../types/scheduling'
import type {
  Availability,
  RegisterPayload,
  ScheduleWithRelations,
  User,
} from '../types/scheduling'
import { useAuth } from './authStore'
import { SchedulingContext } from './schedulingStore'

const EMPTY_AVAILABILITIES: Availability[] = []

export function SchedulingProvider({ children }: { children: ReactNode }) {
  const {
    user: currentUser,
    isLoading: isAuthLoading,
    login: authLogin,
    register: authRegister,
    logout: authLogout,
  } = useAuth()
  const [darkMode, setDarkMode] = useState(false)

  // Read-only availability of every staff (GET /availabilities/all), for Admin/Owner only.
  // `select` runs outside render: entries that have not ended yet come first, so a staff's
  // current entry is the one shown.
  const availabilityQuery = useQuery({
    queryKey: ['availabilities', 'all', currentUser?.id ?? 'guest'],
    queryFn: () => fetchAllAvailabilities(),
    enabled:
      currentUser?.role === Role.ADMIN || currentUser?.role === Role.OWNER,
    select: (data: Availability[]) => {
      const today = new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Jakarta',
      })
      const endOf = (a: Availability) => a.tanggalSelesai ?? a.tanggal
      return [...data].sort(
        (a, b) =>
          Number(endOf(a) < today) - Number(endOf(b) < today) ||
          a.tanggal.localeCompare(b.tanggal),
      )
    },
  })
  const availabilities = availabilityQuery.data ?? EMPTY_AVAILABILITIES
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
    () => schedules.find((s) => s.status === 'SCHEDULED') ?? null,
    [schedules],
  )

  const lastCompletedSchedule = useMemo<ScheduleWithRelations | null>(() => {
    const completed = schedules.filter((s) => s.status === 'COMPLETED')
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
