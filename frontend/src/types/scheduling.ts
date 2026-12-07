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
  nik: string
  email: string
  nama: string
  role: Role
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
}

export interface Availability {
  id: number
  professionId: number
  tanggal: string
  waktuMulai: string
  waktuSelesai: string
  status: boolean
  keterangan: string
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

export interface Schedule {
  id: number
  clientId: number
  professionId: number
  roomId: number
  serviceId: number
  tanggal: string // YYYY-MM-DD
  waktuMulai: string // HH:mm
  waktuSelesai: string // HH:mm
  status: boolean // false = Belum Selesai, true = Sudah Selesai
}

export interface ScheduleWithRelations extends Schedule {
  client: Client
  profession: Profession
  room: Room
  service: Service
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

export interface ScheduleChangeSnapshot {
  tanggal: string
  waktuMulai: string
  waktuSelesai: string
  ruangan: string
}

export interface ScheduleLog {
  id: number
  scheduleId: number
  userId: number
  aktivitas: string
  dataSebelum: string | ScheduleChangeSnapshot
  dataSesudah: string | ScheduleChangeSnapshot
  waktuPerubahan: string
  client?: Client
  profession?: Profession
  changedBy?: Pick<User, 'id' | 'nama' | 'role'>
  scheduleStatus?: 'SELESAI' | 'BELUM_SELESAI' | 'DIBATALKAN'
}

