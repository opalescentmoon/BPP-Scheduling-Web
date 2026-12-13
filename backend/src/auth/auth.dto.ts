import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Keahlian, REGISTRABLE_PROFESI } from '../users/user.js';

export class SignUpDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  username!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/^\d{16}$/, { message: 'NIK must be 16 digits' })
  nik!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  nama!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(100)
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

export class SignInDto {
  @IsString()
  username!: string;

  @IsString()
  password!: string;
}

export class VerifySudoDto {
  @IsString()
  @MinLength(1, { message: 'Password Admin wajib diisi' })
  @MaxLength(100)
  password!: string;
}

