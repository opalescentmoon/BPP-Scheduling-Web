import { Injectable, BadRequestException } from '@nestjs/common';
import { db } from '../../prisma/db.js';
import { CreateAvailabilityDto } from './availabilities.dto.js';

@Injectable()
export class AvailabilitiesService {
  async list() {
    return await db.orm.public.Availabilities.all();
  }
  async create(dto: CreateAvailabilityDto) {
    const waktuMulai = new Date(dto.waktuMulai);
    const waktuSelesai = new Date(dto.waktuSelesai);
    if (waktuSelesai <= waktuMulai) {
        throw new BadRequestException('Waktu mulai harus lebih dulu daripada waktu selesai');
    }
    return await db.orm.public.Availabilities.create({
        professionId: dto.professionId,
        tanggal: dto.tanggal.slice(0, 10),
        waktuMulai,
        waktuSelesai,
    });
    }
}