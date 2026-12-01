import type {
  Availability,
  Client,
  Keahlian,
  Profesi,
  Profession,
  Role,
  Room,
  Schedule,
  Service,
  User,
} from '../types/scheduling'

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000'

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin BPP Consultant',
  OWNER: 'Owner BPP Consultant',
  STAFF: 'Staff BPP Consultant',
}

export const PROFESI_LABELS: Record<Profesi, string> = {
  ADMIN: 'Admin',
  OWNER: 'Owner',
  TERAPIS: 'Terapis',
  PSIKOLOG: 'Psikolog',
}

export const KEAHLIAN_LABELS: Record<Keahlian, string> = {
  TERAPIS_PERILAKU: 'Terapis Perilaku',
  TERAPIS_PEDAGOGI: 'Terapis Pedagogi',
  PSIKOLOG_PENDIDIKAN: 'Psikolog Pendidikan',
  PSIKOLOG_KLINIS_ANAK_DAN_REMAJA: 'Psikolog Klinis Anak & Remaja',
  PSIKOLOG_REMAJA_DAN_DEWASA: 'Psikolog Remaja & Dewasa',
}


//mockup data (INITIAL_*), remove kl dah ada mockup data seed di backend
export const INITIAL_USER: User = {
  id: 1,
  username: 'adisusanto',
  nama: 'Adi Susanto',
  role: 'ADMIN',
  nik: '3174051209950001',
  email: 'adi.susanto@bppconsultant.id',
}

export const INITIAL_PROFESSIONS: Profession[] = [
  {
    id: 1,
    userId: 2,
    nama: 'Budi Setiawan, M.Psi., Psikolog',
    jenisProfesi: 'PSIKOLOG',
    bidangKeahlian: 'PSIKOLOG_REMAJA_DAN_DEWASA',
  },
  {
    id: 2,
    userId: 3,
    nama: 'Hendra M., M.Psi., Psikolog',
    jenisProfesi: 'PSIKOLOG',
    bidangKeahlian: 'PSIKOLOG_KLINIS_ANAK_DAN_REMAJA',
  },
  {
    id: 3,
    userId: 4,
    nama: 'Anggita S., M.Psi., Psikolog',
    jenisProfesi: 'PSIKOLOG',
    bidangKeahlian: 'PSIKOLOG_PENDIDIKAN',
  },
  {
    id: 4,
    userId: 5,
    nama: 'Rina Kusuma, S.Psi.',
    jenisProfesi: 'TERAPIS',
    bidangKeahlian: 'TERAPIS_PERILAKU',
  },
]

export const INITIAL_AVAILABILITIES: Availability[] = [
  {
    id: 1,
    professionId: 1,
    tanggal: '2027-01-09',
    waktuMulai: '08:00',
    waktuSelesai: '16:00',
    status: true,
    keterangan: 'Tersedia dari hari Selasa s/d Jumat (08:00 - 16:00 WIB)',
  },
  {
    id: 2,
    professionId: 2,
    tanggal: '2027-01-10',
    waktuMulai: '10:00',
    waktuSelesai: '17:00',
    status: true,
    keterangan: 'Tersedia dari jam 10:00 - 17:00 WIB',
  },
  {
    id: 3,
    professionId: 3,
    tanggal: '2027-01-10',
    waktuMulai: '09:00',
    waktuSelesai: '15:00',
    status: false,
    keterangan: 'Izin karena menghadiri seminar psikologi pendidikan',
  },
  {
    id: 4,
    professionId: 4,
    tanggal: '2027-01-11',
    waktuMulai: '09:00',
    waktuSelesai: '15:00',
    status: true,
    keterangan: 'Tersedia sesi terapi pagi & siang (09:00 - 15:00 WIB)',
  },
]

export const INITIAL_CLIENTS: Client[] = [
  { id: 100, kodeKlien: '#100', nama: 'Daniel T.' },
  { id: 101, kodeKlien: '#101', nama: 'M. Dheki' },
  { id: 102, kodeKlien: '#102', nama: 'Andi' },
  { id: 103, kodeKlien: '#103', nama: 'Faris' },
  { id: 104, kodeKlien: '#104', nama: 'Nadia' },
]

export const INITIAL_ROOMS: Room[] = [
  { id: 1, namaRuangan: 'Ruang Konseling 1', status: true },
  { id: 2, namaRuangan: 'Ruang Konseling 2', status: true },
  { id: 3, namaRuangan: 'Ruang Terapi Anak & Remaja', status: true },
  { id: 4, namaRuangan: 'Ruang Asesmen Psikologi', status: true },
]

export const INITIAL_SERVICES: Service[] = [
  {
    id: 1,
    namaLayanan: 'Konseling Psikologi Individu',
    deskripsi: 'Sesi konseling tatap muka bersama psikolog klinis/dewasa.',
  },
  {
    id: 2,
    namaLayanan: 'Asesmen Tumbuh Kembang & Pendidikan',
    deskripsi: 'Evaluasi psikologis komprehensif untuk anak dan remaja.',
  },
  {
    id: 3,
    namaLayanan: 'Terapi Perilaku & Pedagogi',
    deskripsi: 'Pendampingan terapi terstruktur sesuai kebutuhan klien.',
  },
]

export const INITIAL_SCHEDULES: Schedule[] = [
  {
    id: 102,
    clientId: 102,
    professionId: 1,
    roomId: 1,
    serviceId: 1,
    tanggal: '2027-01-09',
    waktuMulai: '09:41',
    waktuSelesai: '10:21',
    status: false,
  },
  {
    id: 103,
    clientId: 103,
    professionId: 2,
    roomId: 3,
    serviceId: 2,
    tanggal: '2027-01-10',
    waktuMulai: '13:41',
    waktuSelesai: '14:21',
    status: false,
  },
  {
    id: 104,
    clientId: 104,
    professionId: 1,
    roomId: 2,
    serviceId: 1,
    tanggal: '2027-01-10',
    waktuMulai: '15:41',
    waktuSelesai: '16:21',
    status: false,
  },
  {
    id: 101,
    clientId: 101,
    professionId: 2,
    roomId: 1,
    serviceId: 1,
    tanggal: '2027-01-05',
    waktuMulai: '10:00',
    waktuSelesai: '10:45',
    status: true,
  },
  {
    id: 100,
    clientId: 100,
    professionId: 1,
    roomId: 4,
    serviceId: 2,
    tanggal: '2027-01-04',
    waktuMulai: '13:00',
    waktuSelesai: '14:00',
    status: true,
  },
]

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
]

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

export function formatIndonesianFullDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dateObj = new Date(y, m - 1, d)
  const dayName = INDONESIAN_DAYS[dateObj.getDay()]
  const monthName = INDONESIAN_MONTHS[m - 1]
  return `${dayName}, ${d} ${monthName} ${y}`
}

export function formatShortDate(isoDate: string, includeYear = false): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const monthShort = INDONESIAN_SHORT_MONTHS[m - 1]
  return includeYear ? `${d} ${monthShort} ${y}` : `${d} ${monthShort}`
}

export function formatTimeRangeWIB(start: string, end: string): string {
  return `${start} WIB - ${end} WIB`
}
