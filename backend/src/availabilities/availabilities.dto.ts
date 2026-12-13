import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_PATTERN, TIME_PATTERN } from '../schedules/schedule-rules.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const DATE_MESSAGE = 'Tanggal harus berformat YYYY-MM-DD';
const TIME_MESSAGE = 'Jam harus berformat HH:mm (WIB)';

export class CreateAvailabilityDto {
  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  tanggalMulai!: string;

  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  tanggalSelesai!: string;

  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuMulai!: string;

  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuSelesai!: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  keterangan?: string;
}

export class UpdateAvailabilityDto {
  @IsOptional()
  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  tanggalMulai?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  tanggalSelesai?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuMulai?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuSelesai?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  keterangan?: string;
}

/** Filters for the read-only Admin/Owner view. */
export class ListAllAvailabilitiesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  professionId?: number;

  @IsOptional()
  @IsIn(['PSIKOLOG', 'TERAPIS'])
  jenisProfesi?: 'PSIKOLOG' | 'TERAPIS';

  @IsOptional()
  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  from?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  to?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;
}
