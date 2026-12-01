// referensi buat front end: nnti ngikutin di database/backend kl ada perubahan 

export type Role = 'ADMIN' | 'OWNER' | 'STAFF'

export type Profesi = 'ADMIN' | 'OWNER' | 'TERAPIS' | 'PSIKOLOG'

export type Keahlian =
  | 'TERAPIS_PERILAKU'
  | 'TERAPIS_PEDAGOGI'
  | 'PSIKOLOG_PENDIDIKAN'
  | 'PSIKOLOG_KLINIS_ANAK_DAN_REMAJA'
  | 'PSIKOLOG_REMAJA_DAN_DEWASA'

export interface User {
  id: number
  username: string
  nama: string
  role: Role
  nik?: string
  email?: string
}

export interface RegisterPayload {
  nik: string
  username: string
  nama: string
  email: string
  password: string
  role: Role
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

export interface ScheduleFormInput {
  clientName: string
  professionId: number
  roomId: number
  serviceId: number
  tanggal: string
  waktuMulai: string
  waktuSelesai: string
  status: boolean
}
