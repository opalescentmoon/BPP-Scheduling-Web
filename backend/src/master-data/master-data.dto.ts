import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const toOptionalBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
};

export class ListRoomsQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean({ message: 'Filter status harus bernilai true atau false' })
  status?: boolean;
}

export class CreateRoomDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama ruangan wajib diisi' })
  @MaxLength(100, { message: 'Nama ruangan maksimal 100 karakter' })
  namaRuangan!: string;

  @IsOptional()
  @IsBoolean({ message: 'Status ruangan harus bernilai boolean' })
  status?: boolean;
}

export class UpdateRoomDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama ruangan tidak boleh kosong' })
  @MaxLength(100, { message: 'Nama ruangan maksimal 100 karakter' })
  namaRuangan?: string;

  @IsOptional()
  @IsBoolean({ message: 'Status ruangan harus bernilai boolean' })
  status?: boolean;
}

export class UpdateRoomStatusDto {
  @IsBoolean({ message: 'Status ruangan harus bernilai boolean' })
  status!: boolean;
}

export class ListClientsQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class CreateClientDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama klien wajib diisi' })
  @MaxLength(120, { message: 'Nama klien maksimal 120 karakter' })
  nama!: string;
}

export class UpdateClientDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama klien wajib diisi' })
  @MaxLength(120, { message: 'Nama klien maksimal 120 karakter' })
  nama!: string;
}

export class ListServicesQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class CreateServiceDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama jenis layanan wajib diisi' })
  @MaxLength(120, { message: 'Nama jenis layanan maksimal 120 karakter' })
  namaLayanan!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000, { message: 'Deskripsi layanan maksimal 2000 karakter' })
  deskripsi?: string;
}

export class UpdateServiceDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama jenis layanan tidak boleh kosong' })
  @MaxLength(120, { message: 'Nama jenis layanan maksimal 120 karakter' })
  namaLayanan?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000, { message: 'Deskripsi layanan maksimal 2000 karakter' })
  deskripsi?: string;
}
