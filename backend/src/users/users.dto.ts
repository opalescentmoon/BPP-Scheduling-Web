import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateProfileDto {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nama tidak boleh kosong' })
  @MaxLength(100)
  nama!: string;

  @Transform(trim)
  @IsString()
  @MinLength(3, { message: 'Username minimal 3 karakter' })
  @MaxLength(50)
  username!: string;
}

export class UpdateEmailDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(1, { message: 'Password saat ini wajib diisi' })
  currentPassword!: string;
}

export class UpdatePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Password saat ini wajib diisi' })
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: 'Password baru minimal 8 karakter' })
  @MaxLength(100)
  newPassword!: string;
}
