import { createContext, useContext } from 'react'
import type {
  Availability,
  Client,
  Profession,
  RegisterPayload,
  Room,
  Schedule,
  ScheduleFormInput,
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
  upcomingSchedule: ScheduleWithRelations | null
  lastCompletedSchedule: ScheduleWithRelations | null
  lastCancelledSchedule: ScheduleWithRelations | null
  login: (username: string, password: string) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
  setDarkMode: (enabled: boolean) => void
  createSchedule: (input: ScheduleFormInput) => Schedule
  updateSchedule: (id: number, input: ScheduleFormInput) => void
  cancelSchedule: (id: number) => ScheduleWithRelations | null
  toggleScheduleCompleted: (id: number) => void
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
