import type { Keahlian, Profesi, Role } from '../types/scheduling'

/** Human-readable Indonesian labels for `Profesi` (jenis profesi). */
export const JENIS_PROFESI_LABELS: Record<Profesi, string> = {
  ADMIN: 'Admin',
  OWNER: 'Owner',
  TERAPIS: 'Terapis',
  PSIKOLOG: 'Psikolog',
}

/** Human-readable Indonesian labels for `Keahlian` (bidang keahlian). */
export const BIDANG_KEAHLIAN_LABELS: Record<Keahlian, string> = {
  TERAPIS_PERILAKU: 'Terapis Perilaku',
  TERAPIS_PEDAGOGI: 'Terapis Pedagogi',
  PSIKOLOG_PENDIDIKAN: 'Psikolog Pendidikan',
  PSIKOLOG_KLINIS_ANAK_DAN_REMAJA: 'Psikolog Klinis Anak dan Remaja',
  PSIKOLOG_REMAJA_DAN_DEWASA: 'Psikolog Remaja dan Dewasa',
}

/** Professions that can be chosen during public (staff) registration. */
export type RegistrableProfesi = Extract<Profesi, 'TERAPIS' | 'PSIKOLOG'>

export const REGISTRABLE_PROFESI: RegistrableProfesi[] = ['TERAPIS', 'PSIKOLOG']

/** Specialties available for each registrable profession. */
export const BIDANG_KEAHLIAN_BY_PROFESI: Record<RegistrableProfesi, Keahlian[]> =
  {
    TERAPIS: ['TERAPIS_PERILAKU', 'TERAPIS_PEDAGOGI'],
    PSIKOLOG: [
      'PSIKOLOG_PENDIDIKAN',
      'PSIKOLOG_KLINIS_ANAK_DAN_REMAJA',
      'PSIKOLOG_REMAJA_DAN_DEWASA',
    ],
  }

/** Greeting-header subtitle per profession / role. */
const SUBTITLE_BY_PROFESI: Record<Profesi, string> = {
  TERAPIS: 'Terapis BPP Consultant',
  PSIKOLOG: 'Psikolog BPP Consultant',
  ADMIN: 'Admin BPP Consultant',
  OWNER: 'Owner BPP Consultant',
}

const SUBTITLE_BY_ROLE: Record<Role, string> = {
  ADMIN: 'Admin BPP Consultant',
  OWNER: 'Owner BPP Consultant',
  STAFF: 'Staff BPP Consultant',
}

interface RoleSubtitleSource {
  role: Role
  profession?: { jenisProfesi: Profesi } | null
}

/** Subtitle for the greeting header: profession first, falling back to role. */
export function getRoleSubtitle(user: RoleSubtitleSource | null | undefined): string {
  if (!user) return ''
  const jenis = user.profession?.jenisProfesi
  return jenis ? SUBTITLE_BY_PROFESI[jenis] : SUBTITLE_BY_ROLE[user.role]
}
