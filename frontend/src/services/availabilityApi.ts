import { apiClient } from './apiClient'
import type {
  AllAvailabilitiesQueryParams,
  Availability,
  AvailabilityFormInput,
  ScheduleLog,
  StaffAvailabilityEntry,
} from '../types/scheduling'

const AVAILABILITY_ENDPOINTS = {
  mine: '/availabilities',
  all: '/availabilities/all',
  one: (id: number) => `/availabilities/${id}`,
  scheduleLogs: '/schedule-logs',
} as const

/** Availability as returned by the API (superset of both frontend shapes). */
type AvailabilityDto = StaffAvailabilityEntry & Availability

/** Staff: GET /availabilities — only the signed-in staff's own entries. */
export async function fetchMyAvailabilities(): Promise<StaffAvailabilityEntry[]> {
  const { data } = await apiClient.get<StaffAvailabilityEntry[]>(
    AVAILABILITY_ENDPOINTS.mine,
  )
  return data
}

/** Admin/Owner (read-only): GET /availabilities/all. */
export async function fetchAllAvailabilities(
  params?: AllAvailabilitiesQueryParams,
): Promise<Availability[]> {
  const { data } = await apiClient.get<AvailabilityDto[]>(
    AVAILABILITY_ENDPOINTS.all,
    { params },
  )
  return data
}

export async function createAvailability(
  input: AvailabilityFormInput,
): Promise<StaffAvailabilityEntry> {
  const { data } = await apiClient.post<StaffAvailabilityEntry>(
    AVAILABILITY_ENDPOINTS.mine,
    { ...input, keterangan: input.keterangan.trim() },
  )
  return data
}

export async function updateAvailability(
  id: number,
  input: AvailabilityFormInput,
): Promise<StaffAvailabilityEntry> {
  const { data } = await apiClient.patch<StaffAvailabilityEntry>(
    AVAILABILITY_ENDPOINTS.one(id),
    { ...input, keterangan: input.keterangan.trim() },
  )
  return data
}

export async function deleteAvailability(id: number): Promise<void> {
  await apiClient.delete(AVAILABILITY_ENDPOINTS.one(id))
}

/** GET /schedule-logs — Admin/Owner get all, Staff only their own. */
export async function fetchScheduleLogs(): Promise<ScheduleLog[]> {
  const { data } = await apiClient.get<ScheduleLog[]>(
    AVAILABILITY_ENDPOINTS.scheduleLogs,
  )
  return data
}
