import axios from 'axios'
import type {
  AdminClient,
  AdminRoom,
  AdminRoomsQueryParams,
  AdminSearchQueryParams,
  AdminService,
  AdminStaff,
  AdminStaffDetail,
  AdminStaffQueryParams,
  ClientPayload,
  CreateStaffPayload,
  RoomPayload,
  ServicePayload,
  UpdateStaffPayload,
} from '../types/scheduling'
import { apiClient } from './apiClient'
import { getActiveSudoToken, SUDO_TOKEN_HEADER } from './sudoService'

export const STAFF_HAS_HISTORY_CODE = 'STAFF_HAS_HISTORY'
export const STAFF_HAS_UPCOMING_SCHEDULES_CODE = 'STAFF_HAS_UPCOMING_SCHEDULES'

export const ADMIN_ENDPOINTS = {
  rooms: '/admin/rooms',
  room: (id: number) => `/admin/rooms/${id}`,
  roomStatus: (id: number) => `/admin/rooms/${id}/status`,
  clients: '/admin/clients',
  client: (id: number) => `/admin/clients/${id}`,
  services: '/admin/services',
  service: (id: number) => `/admin/services/${id}`,
  staff: '/admin/staff',
  staffItem: (id: number) => `/admin/staff/${id}`,
  staffEdit: (id: number) => `/admin/staff/${id}/edit`,
  staffAnonymize: (id: number) => `/admin/staff/${id}/anonymize`,
} as const

// ── Rooms ───────────────────────────────────────────────────────────────────

export async function fetchAdminRooms(
  params: AdminRoomsQueryParams = {},
): Promise<AdminRoom[]> {
  const { data } = await apiClient.get<AdminRoom[]>(ADMIN_ENDPOINTS.rooms, {
    params,
  })
  return data
}

export async function createAdminRoom(payload: RoomPayload): Promise<AdminRoom> {
  const { data } = await apiClient.post<AdminRoom>(ADMIN_ENDPOINTS.rooms, payload)
  return data
}

export async function updateAdminRoom(
  id: number,
  payload: Partial<RoomPayload>,
): Promise<AdminRoom> {
  const { data } = await apiClient.patch<AdminRoom>(
    ADMIN_ENDPOINTS.room(id),
    payload,
  )
  return data
}

export async function updateAdminRoomStatus(
  id: number,
  status: boolean,
): Promise<AdminRoom> {
  const { data } = await apiClient.patch<AdminRoom>(
    ADMIN_ENDPOINTS.roomStatus(id),
    { status },
  )
  return data
}

export async function deleteAdminRoom(id: number): Promise<void> {
  await apiClient.delete(ADMIN_ENDPOINTS.room(id))
}

// ── Clients ─────────────────────────────────────────────────────────────────

export async function fetchAdminClients(
  params: AdminSearchQueryParams = {},
): Promise<AdminClient[]> {
  const { data } = await apiClient.get<AdminClient[]>(ADMIN_ENDPOINTS.clients, {
    params,
  })
  return data
}

export async function createAdminClient(
  payload: ClientPayload,
): Promise<AdminClient> {
  const { data } = await apiClient.post<AdminClient>(
    ADMIN_ENDPOINTS.clients,
    payload,
  )
  return data
}

export async function updateAdminClient(
  id: number,
  payload: ClientPayload,
): Promise<AdminClient> {
  const { data } = await apiClient.patch<AdminClient>(
    ADMIN_ENDPOINTS.client(id),
    payload,
  )
  return data
}

export async function deleteAdminClient(id: number): Promise<void> {
  await apiClient.delete(ADMIN_ENDPOINTS.client(id))
}

// ── Services ────────────────────────────────────────────────────────────────

export async function fetchAdminServices(
  params: AdminSearchQueryParams = {},
): Promise<AdminService[]> {
  const { data } = await apiClient.get<AdminService[]>(ADMIN_ENDPOINTS.services, {
    params,
  })
  return data
}

export async function createAdminService(
  payload: ServicePayload,
): Promise<AdminService> {
  const { data } = await apiClient.post<AdminService>(
    ADMIN_ENDPOINTS.services,
    payload,
  )
  return data
}

export async function updateAdminService(
  id: number,
  payload: Partial<ServicePayload>,
): Promise<AdminService> {
  const { data } = await apiClient.patch<AdminService>(
    ADMIN_ENDPOINTS.service(id),
    payload,
  )
  return data
}

export async function deleteAdminService(id: number): Promise<void> {
  await apiClient.delete(ADMIN_ENDPOINTS.service(id))
}

// ── Staff ───────────────────────────────────────────────────────────────────

export async function fetchAdminStaff(
  params: AdminStaffQueryParams = {},
): Promise<AdminStaff[]> {
  const { data } = await apiClient.get<AdminStaff[]>(ADMIN_ENDPOINTS.staff, {
    params,
  })
  return data
}

export async function fetchAdminStaffForEdit(
  id: number,
): Promise<AdminStaffDetail> {
  const { data } = await apiClient.get<AdminStaffDetail>(
    ADMIN_ENDPOINTS.staffEdit(id),
  )
  return data
}

export async function createAdminStaff(
  payload: CreateStaffPayload,
): Promise<AdminStaff> {
  const { data } = await apiClient.post<AdminStaff>(
    ADMIN_ENDPOINTS.staff,
    payload,
  )
  return data
}

export async function updateAdminStaff(
  id: number,
  payload: UpdateStaffPayload,
): Promise<AdminStaff> {
  const sudoToken = getActiveSudoToken()
  const { data } = await apiClient.patch<AdminStaff>(
    ADMIN_ENDPOINTS.staffItem(id),
    payload,
    sudoToken ? { headers: { [SUDO_TOKEN_HEADER]: sudoToken } } : undefined,
  )
  return data
}

export async function deleteAdminStaff(id: number): Promise<void> {
  await apiClient.delete(ADMIN_ENDPOINTS.staffItem(id))
}

export async function anonymizeAdminStaff(id: number): Promise<AdminStaff> {
  const sudoToken = getActiveSudoToken()
  const { data } = await apiClient.post<AdminStaff>(
    ADMIN_ENDPOINTS.staffAnonymize(id),
    {},
    sudoToken ? { headers: { [SUDO_TOKEN_HEADER]: sudoToken } } : undefined,
  )
  return data
}

interface StaffLifecycleErrorBody {
  code?: string
  canDeactivate?: boolean
  upcomingScheduleCount?: number
}

export function isStaffHasHistoryError(error: unknown): boolean {
  if (!axios.isAxiosError<StaffLifecycleErrorBody>(error)) {
    return false
  }
  return (
    error.response?.status === 409 &&
    error.response?.data?.code === STAFF_HAS_HISTORY_CODE
  )
}
