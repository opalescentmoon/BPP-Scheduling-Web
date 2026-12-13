import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Keahlian, REGISTRABLE_PROFESI } from '../users/user.js';

export const STAFF_STATUS_FILTERS = ['ACTIVE', 'INACTIVE'] as const;
export type StaffStatusFilter = (typeof STAFF_STATUS_FILTERS)[number];

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class ListStaffQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(REGISTRABLE_PROFESI, {
    message: 'Filter jenisProfesi harus TERAPIS atau PSIKOLOG',
  })
  jenisProfesi?: (typeof REGISTRABLE_PROFESI)[number];

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(STAFF_STATUS_FILTERS, {
    message: 'Filter status harus ACTIVE atau INACTIVE',
  })
  status?: StaffStatusFilter;
}

export class CreateStaffDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama wajib diisi' })
  @MaxLength(100, { message: 'Nama maksimal 100 karakter' })
  nama!: string;

  @Transform(trim)
  @IsString()
  @MinLength(3, { message: 'Username minimal 3 karakter' })
  @MaxLength(50, { message: 'Username maksimal 50 karakter' })
  username!: string;

  @Transform(trim)
  @IsString()
  @Matches(/^\d{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' })
  nik!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @MaxLength(100, { message: 'Password maksimal 100 karakter' })
  password!: string;

  @IsIn(REGISTRABLE_PROFESI, {
    message: 'Jenis Profesi harus Terapis atau Psikolog',
  })
  jenisProfesi!: (typeof REGISTRABLE_PROFESI)[number];

  @IsIn(Object.values(Keahlian), {
    message: 'Bidang Keahlian wajib dipilih dan harus valid',
  })
  bidangKeahlian!: Keahlian;
}

export class UpdateStaffDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama tidak boleh kosong' })
  @MaxLength(100, { message: 'Nama maksimal 100 karakter' })
  nama?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(3, { message: 'Username minimal 3 karakter' })
  @MaxLength(50, { message: 'Username maksimal 50 karakter' })
  username?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^\d{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' })
  nik?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsIn(REGISTRABLE_PROFESI, {
    message: 'Jenis Profesi harus Terapis atau Psikolog',
  })
  jenisProfesi?: (typeof REGISTRABLE_PROFESI)[number];

  @IsOptional()
  @IsIn(Object.values(Keahlian), {
    message: 'Bidang Keahlian harus valid',
  })
  bidangKeahlian?: Keahlian;

  @IsOptional()
  @IsBoolean({ message: 'Status aktif harus berupa boolean' })
  isActive?: boolean;
}
