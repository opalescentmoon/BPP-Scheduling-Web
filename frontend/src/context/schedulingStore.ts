import { createContext, useContext } from 'react'
import type {
  Availability,
  Client,
  Profession,
  RegisterPayload,
  Room,
  ScheduleWithRelations,
  Service,
  User,
} from '../types/scheduling'

export interface SchedulingContextValue {
  currentUser: User | null
  isAuthLoading: boolean
  darkMode: boolean
  clients: Client[]
  professions: Profession[]
  availabilities: Availability[]
  rooms: Room[]
  services: Service[]
  schedules: ScheduleWithRelations[]
  isSchedulesLoading: boolean
  schedulesError: Error | null
  refetchSchedules: () => void
  upcomingSchedule: ScheduleWithRelations | null
  lastCompletedSchedule: ScheduleWithRelations | null
  lastCancelledSchedule: ScheduleWithRelations | null
  rememberCancelledSchedule: (schedule: ScheduleWithRelations | null) => void
  login: (username: string, password: string) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
  setDarkMode: (enabled: boolean) => void
  getScheduleById: (id: number) => ScheduleWithRelations | undefined
}

export const SchedulingContext = createContext<
  SchedulingContextValue | undefined
>(undefined)

export function useScheduling(): SchedulingContextValue {
  const ctx = useContext(SchedulingContext)
  if (!ctx) {
    throw new Error('useScheduling must be used inside <SchedulingProvider>')
  }
  return ctx
}
