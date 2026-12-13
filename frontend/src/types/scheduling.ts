// referensi buat front end: nnti ngikutin di database/backend kl ada perubahan 

export const Role = {
  ADMIN: 'ADMIN',
  OWNER: 'OWNER',
  STAFF: 'STAFF',
} as const

export type Role = (typeof Role)[keyof typeof Role]

export type Profesi = 'ADMIN' | 'OWNER' | 'TERAPIS' | 'PSIKOLOG'

export type Keahlian =
  | 'TERAPIS_PERILAKU'
  | 'TERAPIS_PEDAGOGI'
  | 'PSIKOLOG_PENDIDIKAN'
  | 'PSIKOLOG_KLINIS_ANAK_DAN_REMAJA'
  | 'PSIKOLOG_REMAJA_DAN_DEWASA'

export interface UserProfession {
  id: number
  jenisProfesi: Profesi
  bidangKeahlian: Keahlian | null
}

export interface User {
  id: number
  username: string
  nik: string | null
  email: string
  nama: string
  role: Role
  isActive?: boolean
  profession: UserProfession | null
}

export interface LoginPayload {
  username: string
  password: string
}

export interface RegisterPayload {
  nik: string
  username: string
  nama: string
  email: string
  password: string
  jenisProfesi: Profesi
  bidangKeahlian: Keahlian
}

export interface UpdateProfilePayload {
  nama: string
  username: string
}

export interface UpdateEmailPayload {
  email: string
  currentPassword: string
}

export interface UpdatePasswordPayload {
  currentPassword: string
  newPassword: string
}

export interface AuthResponse {
  user: User
  accessToken: string
}

export interface Profession {
  id: number
  userId: number
  nama: string
  jenisProfesi: Profesi
  bidangKeahlian: Keahlian | null
  isActive?: boolean
}

export interface Availability {
  id: number
  professionId: number
  tanggal: string
  tanggalMulai?: string
  tanggalSelesai?: string
  waktuMulai: string
  waktuSelesai: string
  status: boolean
  keterangan: string
  profession?: Profession
}

export interface AllAvailabilitiesQueryParams {
  professionId?: number
  jenisProfesi?: 'PSIKOLOG' | 'TERAPIS'
  from?: string
  to?: string
  search?: string
}

export interface Client {
  id: number
  kodeKlien: string
  nama: string
}

export interface Room {
  id: number
  namaRuangan: string
  status: boolean
}

export interface Service {
  id: number
  namaLayanan: string
  deskripsi: string
}

export const SCHEDULE_STATUSES = [
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const

export type ScheduleStatus = (typeof SCHEDULE_STATUSES)[number]

export interface Schedule {
  id: number
  clientId: number
  professionId: number
  roomId: number
  serviceId: number
  tanggal: string // YYYY-MM-DD
  waktuMulai: string // HH:mm
  waktuSelesai: string // HH:mm
  status: ScheduleStatus
}

export interface ScheduleWithRelations extends Schedule {
  client: Client
  profession: Profession
  room: Room
  service: Service
}

export type SessionHistoryStatus = ScheduleStatus

export interface ScheduleHistoryQueryParams {
  staffId?: number
  from?: string
  to?: string
  status?: SessionHistoryStatus
  page?: number
  limit?: number
}

export interface ScheduleHistoryItem extends ScheduleWithRelations {
  sessionStatus: SessionHistoryStatus | (string & {})
}

export interface ScheduleHistoryMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ScheduleHistoryResponse {
  items: ScheduleHistoryItem[]
  meta: ScheduleHistoryMeta
}

/** Body of POST /schedules (and, partially, PATCH /schedules/:id). */
export interface SchedulePayload {
  clientName: string
  professionId: number
  roomId: number
  serviceId: number
  tanggal: string // YYYY-MM-DD, must be after today (WIB)
  waktuMulai: string // HH:mm WIB
  waktuSelesai: string // HH:mm WIB
}

/** One clashing schedule, from a 409 response of POST/PATCH /schedules. */
export interface ScheduleConflict {
  id: number
  bentrok: ('PSIKOLOG_TERAPIS' | 'RUANGAN')[]
  klien: string
  psikologTerapis: string
  ruangan: string
  tanggal: string
  waktuMulai: string
  waktuSelesai: string
}

export interface AvailabilityFormInput {
  tanggalMulai: string
  tanggalSelesai: string
  waktuMulai: string
  waktuSelesai: string
  status: boolean
  keterangan: string
}

export interface StaffAvailabilityEntry {
  id: number
  tanggalMulai: string
  tanggalSelesai: string
  waktuMulai: string
  waktuSelesai: string
  status: boolean
  keterangan: string
}

export type LogActorType = 'USER' | 'SYSTEM'

export interface ScheduleChangeSnapshot {
  tanggal: string
  waktuMulai: string
  waktuSelesai: string
  ruangan: string
  status?: ScheduleStatus | boolean
  statusBefore?: ScheduleStatus
  statusAfter?: ScheduleStatus
  source?: string
  actorType?: LogActorType
  actorRole?: string
  reason?: string
}

export interface ScheduleLog {
  id: number
  scheduleId: number
  userId: number | null
  actorType?: LogActorType
  aktivitas: string
  dataSebelum: string | ScheduleChangeSnapshot
  dataSesudah: string | ScheduleChangeSnapshot
  waktuPerubahan: string
  client?: Client
  profession?: Profession
  changedBy?: Pick<User, 'id' | 'nama' | 'role'> | null
  scheduleStatus?: ScheduleStatus | 'SELESAI' | 'BELUM_SELESAI' | 'DIBATALKAN'
  source?: string
  reason?: string
}

// ── Admin Master Data & Staff Management ──────────────────────────────────

export interface AdminRoom extends Room {
  scheduleCount: number
}

export interface AdminClient extends Client {
  scheduleCount: number
}

export interface AdminService extends Service {
  scheduleCount: number
}

export interface AdminStaff extends Omit<User, 'nik' | 'isActive'> {
  isActive: boolean
  anonymizedAt: string | null
  scheduleCount: number
  upcomingScheduleCount: number
  availabilityCount: number
  logCount: number
}

export interface AdminStaffDetail extends AdminStaff {
  nik: string | null
}

export interface AdminRoomsQueryParams {
  search?: string
  status?: boolean
}

export interface AdminSearchQueryParams {
  search?: string
}

export type AdminStaffStatusFilter = 'ACTIVE' | 'INACTIVE'

export interface AdminStaffQueryParams {
  search?: string
  jenisProfesi?: 'PSIKOLOG' | 'TERAPIS'
  status?: AdminStaffStatusFilter
}

export interface RoomPayload {
  namaRuangan: string
  status?: boolean
}

export interface ClientPayload {
  nama: string
}

export interface ServicePayload {
  namaLayanan: string
  deskripsi?: string
}

export interface CreateStaffPayload {
  nama: string
  username: string
  nik: string
  email: string
  password: string
  jenisProfesi: 'PSIKOLOG' | 'TERAPIS'
  bidangKeahlian: Keahlian
}

export interface UpdateStaffPayload {
  nama?: string
  username?: string
  nik?: string
  email?: string
  jenisProfesi?: 'PSIKOLOG' | 'TERAPIS'
  bidangKeahlian?: Keahlian
  isActive?: boolean
}

