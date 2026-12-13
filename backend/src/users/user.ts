export const Role = {
  ADMIN: 'ADMIN',
  OWNER: 'OWNER',
  STAFF: 'STAFF',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const Profesi = {
  ADMIN: 'ADMIN',
  OWNER: 'OWNER',
  TERAPIS: 'TERAPIS',
  PSIKOLOG: 'PSIKOLOG',
} as const;

export type Profesi = (typeof Profesi)[keyof typeof Profesi];

export const Keahlian = {
  TERAPIS_PERILAKU: 'TERAPIS_PERILAKU',
  TERAPIS_PEDAGOGI: 'TERAPIS_PEDAGOGI',
  PSIKOLOG_PENDIDIKAN: 'PSIKOLOG_PENDIDIKAN',
  PSIKOLOG_KLINIS_ANAK_DAN_REMAJA: 'PSIKOLOG_KLINIS_ANAK_DAN_REMAJA',
  PSIKOLOG_REMAJA_DAN_DEWASA: 'PSIKOLOG_REMAJA_DAN_DEWASA',
} as const;

export type Keahlian = (typeof Keahlian)[keyof typeof Keahlian];

/** Public-registration professions and the specialties allowed for each. */
export const REGISTRABLE_PROFESI = [Profesi.TERAPIS, Profesi.PSIKOLOG] as const;

export const KEAHLIAN_BY_PROFESI: Record<
  (typeof REGISTRABLE_PROFESI)[number],
  readonly Keahlian[]
> = {
  TERAPIS: [Keahlian.TERAPIS_PERILAKU, Keahlian.TERAPIS_PEDAGOGI],
  PSIKOLOG: [
    Keahlian.PSIKOLOG_PENDIDIKAN,
    Keahlian.PSIKOLOG_KLINIS_ANAK_DAN_REMAJA,
    Keahlian.PSIKOLOG_REMAJA_DAN_DEWASA,
  ],
};

export interface UserProfession {
  id: number;
  jenisProfesi: Profesi;
  bidangKeahlian: Keahlian | null;
}

export interface User {
  id: number;
  username: string;
  nik: string | null;
  email: string;
  nama: string;
  role: Role;
  isActive: boolean;
  profession: UserProfession | null;
}
