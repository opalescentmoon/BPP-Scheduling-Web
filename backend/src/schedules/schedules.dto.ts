import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_PATTERN, TIME_PATTERN } from './schedule-rules.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const DATE_MESSAGE = 'tanggal harus berformat YYYY-MM-DD';
const TIME_MESSAGE = 'Jam harus berformat HH:mm (WIB)';

export class CreateScheduleDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama Klien wajib diisi' })
  @MaxLength(120)
  clientName!: string;

  @IsInt()
  @Min(1)
  professionId!: number;

  @IsInt()
  @Min(1)
  roomId!: number;

  @IsInt()
  @Min(1)
  serviceId!: number;

  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  tanggal!: string;

  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuMulai!: string;

  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuSelesai!: string;
}

export class UpdateScheduleDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nama Klien wajib diisi' })
  @MaxLength(120)
  clientName?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  professionId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  roomId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  serviceId?: number;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: DATE_MESSAGE })
  tanggal?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuMulai?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: TIME_MESSAGE })
  waktuSelesai?: string;
}

export class UpdateScheduleStatusDto {
  @IsBoolean()
  status!: boolean;
}

export class ListSchedulesQueryDto {
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'from harus berformat YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'to harus berformat YYYY-MM-DD' })
  to?: string;
}
