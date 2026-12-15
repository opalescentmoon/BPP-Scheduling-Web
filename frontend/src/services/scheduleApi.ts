import axios from 'axios'
import type {
  Client,
  Profession,
  Room,
  ScheduleConflict,
  ScheduleHistoryQueryParams,
  ScheduleHistoryResponse,
  SchedulePayload,
  ScheduleStatus,
  ScheduleWithRelations,
  Service,
} from '../types/scheduling'
import { apiClient } from './apiClient'

export const SCHEDULE_ENDPOINTS = {
  schedules: '/schedules',
  scheduleHistory: '/schedules/history',
  schedule: (id: number) => `/schedules/${id}`,
  scheduleStatus: (id: number) => `/schedules/${id}/status`,
  rooms: '/rooms',
  services: '/services',
  professions: '/professions',
  clients: '/clients',
} as const

export interface ScheduleRange {
  from?: string
  to?: string
  status?: ScheduleStatus
}

export async function fetchSchedules(
  range: ScheduleRange = {},
): Promise<ScheduleWithRelations[]> {
  const { data } = await apiClient.get<ScheduleWithRelations[]>(
    SCHEDULE_ENDPOINTS.schedules,
    { params: range },
  )
  return data
}

export async function fetchScheduleHistory(
  params: ScheduleHistoryQueryParams = {},
): Promise<ScheduleHistoryResponse> {
  const { data } = await apiClient.get<ScheduleHistoryResponse>(
    SCHEDULE_ENDPOINTS.scheduleHistory,
    { params },
  )
  return data
}

export async function createSchedule(
  payload: SchedulePayload,
): Promise<ScheduleWithRelations> {
  const { data } = await apiClient.post<ScheduleWithRelations>(
    SCHEDULE_ENDPOINTS.schedules,
    payload,
  )
  return data
}

export async function updateSchedule(
  id: number,
  payload: Partial<SchedulePayload>,
): Promise<ScheduleWithRelations> {
  const { data } = await apiClient.patch<ScheduleWithRelations>(
    SCHEDULE_ENDPOINTS.schedule(id),
    payload,
  )
  return data
}

export async function updateScheduleStatus(
  id: number,
  status: ScheduleStatus,
): Promise<ScheduleWithRelations> {
  const { data } = await apiClient.patch<ScheduleWithRelations>(
    SCHEDULE_ENDPOINTS.scheduleStatus(id),
    { status },
  )
  return data
}

export async function deleteSchedule(id: number): Promise<void> {
  await apiClient.delete(SCHEDULE_ENDPOINTS.schedule(id))
}

export async function fetchRooms(): Promise<Room[]> {
  const { data } = await apiClient.get<Room[]>(SCHEDULE_ENDPOINTS.rooms)
  return data
}

export async function fetchServices(): Promise<Service[]> {
  const { data } = await apiClient.get<Service[]>(SCHEDULE_ENDPOINTS.services)
  return data
}

export async function fetchProfessions(
  options: { includeInactive?: boolean } = {},
): Promise<Profession[]> {
  const { data } = await apiClient.get<Profession[]>(
    SCHEDULE_ENDPOINTS.professions,
    options.includeInactive ? { params: { includeInactive: 'true' } } : undefined,
  )
  return data
}

export async function fetchClients(): Promise<Client[]> {
  const { data } = await apiClient.get<Client[]>(SCHEDULE_ENDPOINTS.clients)
  return data
}

/** The clashing schedules from a 409 response, or [] for any other error. */
export function getScheduleConflicts(error: unknown): ScheduleConflict[] {
  if (axios.isAxiosError<{ conflicts?: ScheduleConflict[] }>(error)) {
    if (error.response?.status === 409) {
      return error.response.data?.conflicts ?? []
    }
  }
  return []
}
