import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/authStore'
import {
  anonymizeAdminStaff,
  createAdminClient,
  createAdminRoom,
  createAdminService,
  createAdminStaff,
  deleteAdminClient,
  deleteAdminRoom,
  deleteAdminService,
  deleteAdminStaff,
  fetchAdminClients,
  fetchAdminRooms,
  fetchAdminServices,
  fetchAdminStaff,
  fetchAdminStaffForEdit,
  updateAdminClient,
  updateAdminRoom,
  updateAdminRoomStatus,
  updateAdminService,
  updateAdminStaff,
} from '../services/adminMasterApi'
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
import { Role } from '../types/scheduling'
import { scheduleQueryKeys } from './useSchedules'

export const adminMasterQueryKeys = {
  roomsAll: ['admin-master', 'rooms'] as const,
  rooms: (params: AdminRoomsQueryParams) =>
    ['admin-master', 'rooms', params] as const,
  clientsAll: ['admin-master', 'clients'] as const,
  clients: (params: AdminSearchQueryParams) =>
    ['admin-master', 'clients', params] as const,
  servicesAll: ['admin-master', 'services'] as const,
  services: (params: AdminSearchQueryParams) =>
    ['admin-master', 'services', params] as const,
  staffAll: ['admin-master', 'staff'] as const,
  staff: (params: AdminStaffQueryParams) =>
    ['admin-master', 'staff', params] as const,
  staffEdit: (id: number) => ['admin-master', 'staff', 'edit', id] as const,
}

// ── Rooms Hooks ─────────────────────────────────────────────────────────────

export function useAdminRoomsQuery(params: AdminRoomsQueryParams = {}) {
  const { user, isAuthenticated } = useAuth()
  return useQuery<AdminRoom[]>({
    queryKey: adminMasterQueryKeys.rooms(params),
    queryFn: () => fetchAdminRooms(params),
    enabled: isAuthenticated && user?.role === Role.ADMIN,
    staleTime: 10_000,
  })
}

function useInvalidateRooms() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminMasterQueryKeys.roomsAll }),
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.rooms }),
    ])
}

export function useCreateRoomMutation() {
  const invalidate = useInvalidateRooms()
  return useMutation<AdminRoom, Error, RoomPayload>({
    mutationFn: createAdminRoom,
    onSuccess: invalidate,
  })
}

export function useUpdateRoomMutation() {
  const invalidate = useInvalidateRooms()
  return useMutation<AdminRoom, Error, { id: number; payload: Partial<RoomPayload> }>({
    mutationFn: ({ id, payload }) => updateAdminRoom(id, payload),
    onSuccess: invalidate,
  })
}

export function useUpdateRoomStatusMutation() {
  const invalidate = useInvalidateRooms()
  return useMutation<AdminRoom, Error, { id: number; status: boolean }>({
    mutationFn: ({ id, status }) => updateAdminRoomStatus(id, status),
    onSuccess: invalidate,
  })
}

export function useDeleteRoomMutation() {
  const invalidate = useInvalidateRooms()
  return useMutation<void, Error, number>({
    mutationFn: deleteAdminRoom,
    onSuccess: invalidate,
  })
}

// ── Clients Hooks ───────────────────────────────────────────────────────────

export function useAdminClientsQuery(params: AdminSearchQueryParams = {}) {
  const { user, isAuthenticated } = useAuth()
  return useQuery<AdminClient[]>({
    queryKey: adminMasterQueryKeys.clients(params),
    queryFn: () => fetchAdminClients(params),
    enabled: isAuthenticated && user?.role === Role.ADMIN,
    staleTime: 10_000,
  })
}

function useInvalidateClients() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminMasterQueryKeys.clientsAll }),
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.clients }),
    ])
}

export function useCreateClientMutation() {
  const invalidate = useInvalidateClients()
  return useMutation<AdminClient, Error, ClientPayload>({
    mutationFn: createAdminClient,
    onSuccess: invalidate,
  })
}

export function useUpdateClientMutation() {
  const invalidate = useInvalidateClients()
  return useMutation<AdminClient, Error, { id: number; payload: ClientPayload }>({
    mutationFn: ({ id, payload }) => updateAdminClient(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteClientMutation() {
  const invalidate = useInvalidateClients()
  return useMutation<void, Error, number>({
    mutationFn: deleteAdminClient,
    onSuccess: invalidate,
  })
}

// ── Services Hooks ──────────────────────────────────────────────────────────

export function useAdminServicesQuery(params: AdminSearchQueryParams = {}) {
  const { user, isAuthenticated } = useAuth()
  return useQuery<AdminService[]>({
    queryKey: adminMasterQueryKeys.services(params),
    queryFn: () => fetchAdminServices(params),
    enabled: isAuthenticated && user?.role === Role.ADMIN,
    staleTime: 10_000,
  })
}

function useInvalidateServices() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminMasterQueryKeys.servicesAll }),
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.services }),
    ])
}

export function useCreateServiceMutation() {
  const invalidate = useInvalidateServices()
  return useMutation<AdminService, Error, ServicePayload>({
    mutationFn: createAdminService,
    onSuccess: invalidate,
  })
}

export function useUpdateServiceMutation() {
  const invalidate = useInvalidateServices()
  return useMutation<
    AdminService,
    Error,
    { id: number; payload: Partial<ServicePayload> }
  >({
    mutationFn: ({ id, payload }) => updateAdminService(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteServiceMutation() {
  const invalidate = useInvalidateServices()
  return useMutation<void, Error, number>({
    mutationFn: deleteAdminService,
    onSuccess: invalidate,
  })
}

// ── Staff Hooks ─────────────────────────────────────────────────────────────

export function useAdminStaffQuery(params: AdminStaffQueryParams = {}) {
  const { user, isAuthenticated } = useAuth()
  return useQuery<AdminStaff[]>({
    queryKey: adminMasterQueryKeys.staff(params),
    queryFn: () => fetchAdminStaff(params),
    enabled: isAuthenticated && user?.role === Role.ADMIN,
    staleTime: 10_000,
  })
}

export function useAdminStaffEditQuery(id: number | null) {
  const { user, isAuthenticated } = useAuth()
  return useQuery<AdminStaffDetail>({
    queryKey: adminMasterQueryKeys.staffEdit(id ?? 0),
    queryFn: () => fetchAdminStaffForEdit(id!),
    enabled: isAuthenticated && user?.role === Role.ADMIN && id !== null,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
}

function useInvalidateStaff() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminMasterQueryKeys.staffAll }),
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.professions }),
      queryClient.invalidateQueries({
        queryKey: scheduleQueryKeys.professionsAll,
      }),
      queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['availabilities'] }),
    ])
}

export function useCreateStaffMutation() {
  const invalidate = useInvalidateStaff()
  return useMutation<AdminStaff, Error, CreateStaffPayload>({
    mutationFn: createAdminStaff,
    onSuccess: invalidate,
  })
}

export function useUpdateStaffMutation() {
  const invalidate = useInvalidateStaff()
  return useMutation<
    AdminStaff,
    Error,
    { id: number; payload: UpdateStaffPayload }
  >({
    mutationFn: ({ id, payload }) => updateAdminStaff(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteStaffMutation() {
  const invalidate = useInvalidateStaff()
  return useMutation<void, Error, number>({
    mutationFn: deleteAdminStaff,
    onSuccess: invalidate,
  })
}

export function useAnonymizeStaffMutation() {
  const invalidate = useInvalidateStaff()
  return useMutation<AdminStaff, Error, number>({
    mutationFn: anonymizeAdminStaff,
    onSuccess: invalidate,
  })
}
