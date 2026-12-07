import { IsDateString, IsInt } from 'class-validator';

export class CreateAvailabilityDto {
  @IsInt()
  professionId!: number;

  @IsDateString()
  tanggal!: string;

  @IsDateString()
  waktuMulai!: string;

  @IsDateString()
  waktuSelesai!: string;
}