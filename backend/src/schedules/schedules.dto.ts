import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_PATTERN, TIME_PATTERN } from './schedule-rules.js';
import {
  SCHEDULE_STATUSES,
  type ScheduleStatus,
  type SessionHistoryStatus,
} from './schedules.types.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const toOptionalInt = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  return typeof value === 'number' ? value : Number(value);
};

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
  @IsIn(SCHEDULE_STATUSES, {
    message:
      'Status jadwal harus salah satu dari SCHEDULED, COMPLETED, CANCELLED, atau NO_SHOW',
  })
  status!: ScheduleStatus;
}

export class ListSchedulesQueryDto {
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'from harus berformat YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'to harus berformat YYYY-MM-DD' })
  to?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(SCHEDULE_STATUSES)
  status?: ScheduleStatus;
}

export class ListScheduleHistoryQueryDto {
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(1)
  staffId?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Matches(DATE_PATTERN, { message: 'from harus berformat YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Matches(DATE_PATTERN, { message: 'to harus berformat YYYY-MM-DD' })
  to?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(SCHEDULE_STATUSES)
  status?: SessionHistoryStatus;

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
