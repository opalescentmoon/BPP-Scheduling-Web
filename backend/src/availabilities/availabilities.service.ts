import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  getJakartaDayOfWeek,
  isValidDate,
  isWithinOperationalHours,
  toJakartaInstant,
} from '../schedules/schedule-rules.js';
import type { User } from '../users/user.js';
import type {
  CreateAvailabilityDto,
  ListAllAvailabilitiesQueryDto,
  UpdateAvailabilityDto,
} from './availabilities.dto.js';
import {
  AvailabilitiesRepository,
  type AvailabilityView,
} from './availabilities.repository.js';

export const AVAILABILITY_MESSAGES = {
  notFound: 'Jadwal ketersediaan tidak ditemukan',
  notOwner: 'Anda hanya dapat mengelola jadwal ketersediaan milik sendiri',
  noProfession: 'Akun Anda belum memiliki profil psikolog/terapis',
  invalidDate: 'Tanggal tidak valid',
  invalidDateRange: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
  invalidTimeRange: 'Jam selesai harus lebih besar dari jam mulai',
  outsideOperationalSchedule:
    'Jadwal ketersediaan hanya dapat diatur pada hari operasional biro (Senin–Sabtu, pukul 09.00–16.00 WIB).',
  overlap: 'Jadwal ketersediaan bentrok dengan jadwal ketersediaan Anda yang sudah ada',
} as const;

@Injectable()
export class AvailabilitiesService {
  constructor(private readonly repository: AvailabilitiesRepository) {}

  /** STAFF: only their own availabilities. */
  async listMine(user: User): Promise<AvailabilityView[]> {
    return this.repository.listByProfession(ownProfessionId(user));
  }

  /** ADMIN / OWNER, read-only: every staff's availabilities, optionally filtered. */
  async listAll(query: ListAllAvailabilitiesQueryDto): Promise<AvailabilityView[]> {
    if (query.from !== undefined && !isValidDate(query.from)) {
      throw new BadRequestException(AVAILABILITY_MESSAGES.invalidDate);
    }
    if (query.to !== undefined && !isValidDate(query.to)) {
      throw new BadRequestException(AVAILABILITY_MESSAGES.invalidDate);
    }
    if (query.from !== undefined && query.to !== undefined && query.to < query.from) {
      throw new BadRequestException(AVAILABILITY_MESSAGES.invalidDateRange);
    }

    const search = query.search ? query.search.toLowerCase() : undefined;
    const rows = await this.repository.listAll();
    return rows.filter(
      (row) =>
        (query.professionId === undefined || row.professionId === query.professionId) &&
        (query.jenisProfesi === undefined ||
          row.profession?.jenisProfesi === query.jenisProfesi) &&
        (query.from === undefined || row.tanggalSelesai >= query.from) &&
        (query.to === undefined || row.tanggalMulai <= query.to) &&
        (search === undefined ||
          (row.profession?.nama ?? '').toLowerCase().includes(search)),
    );
  }

  async create(user: User, dto: CreateAvailabilityDto): Promise<AvailabilityView> {
    const professionId = ownProfessionId(user);
    const slot = buildSlot(dto.tanggalMulai, dto.tanggalSelesai, dto.waktuMulai, dto.waktuSelesai);

    return this.repository.transaction(async (tx) => {
      if (!(await tx.lockProfession(professionId))) {
        throw new ForbiddenException(AVAILABILITY_MESSAGES.noProfession);
      }
      assertNoOverlap(await tx.listByProfession(professionId), slot);
      const id = await tx.insert(professionId, {
        tanggal: slot.tanggalMulai,
        tanggalSelesai: slot.tanggalSelesai,
        waktuMulai: toJakartaInstant(slot.tanggalMulai, slot.waktuMulai),
        waktuSelesai: toJakartaInstant(slot.tanggalMulai, slot.waktuSelesai),
        status: dto.status ?? true,
        keterangan: dto.keterangan ?? '',
      });
      return (await tx.findById(id))!;
    });
  }

  async update(
    user: User,
    id: number,
    dto: UpdateAvailabilityDto,
  ): Promise<AvailabilityView> {
    const professionId = ownProfessionId(user);

    return this.repository.transaction(async (tx) => {
      if (!(await tx.lockProfession(professionId))) {
        throw new ForbiddenException(AVAILABILITY_MESSAGES.noProfession);
      }
      const existing = await tx.findById(id);
      if (!existing) throw new NotFoundException(AVAILABILITY_MESSAGES.notFound);
      if (existing.professionId !== professionId) {
        throw new ForbiddenException(AVAILABILITY_MESSAGES.notOwner);
      }

      const slot = buildSlot(
        dto.tanggalMulai ?? existing.tanggalMulai,
        dto.tanggalSelesai ?? existing.tanggalSelesai,
        dto.waktuMulai ?? existing.waktuMulai,
        dto.waktuSelesai ?? existing.waktuSelesai,
      );
      assertNoOverlap(await tx.listByProfession(professionId), slot, id);

      await tx.update(id, {
        tanggal: slot.tanggalMulai,
        tanggalSelesai: slot.tanggalSelesai,
        waktuMulai: toJakartaInstant(slot.tanggalMulai, slot.waktuMulai),
        waktuSelesai: toJakartaInstant(slot.tanggalMulai, slot.waktuSelesai),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.keterangan !== undefined && { keterangan: dto.keterangan }),
      });
      return (await tx.findById(id))!;
    });
  }

  async remove(user: User, id: number): Promise<void> {
    const professionId = ownProfessionId(user);
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException(AVAILABILITY_MESSAGES.notFound);
    if (existing.professionId !== professionId) {
      throw new ForbiddenException(AVAILABILITY_MESSAGES.notOwner);
    }
    await this.repository.transaction(async (tx) => {
      await tx.delete(id);
    });
  }
}

/** The caller's own profession id; a STAFF user without a profile cannot own anything. */
function ownProfessionId(user: User): number {
  if (user.profession?.id === undefined) {
    throw new ForbiddenException(AVAILABILITY_MESSAGES.noProfession);
  }
  return user.profession.id;
}

interface Slot {
  tanggalMulai: string;
  tanggalSelesai: string;
  waktuMulai: string;
  waktuSelesai: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True when any date in the inclusive WIB range `[tanggalMulai, tanggalSelesai]`
 * falls on Sunday (`dayOfWeek === 0` in `Asia/Jakarta`).
 */
function hasSundayInRange(tanggalMulai: string, tanggalSelesai: string): boolean {
  const startDay = getJakartaDayOfWeek(tanggalMulai);
  if (startDay <= 0) return true;
  const diffDays = Math.round(
    (toJakartaInstant(tanggalSelesai, '00:00').getTime() -
      toJakartaInstant(tanggalMulai, '00:00').getTime()) /
      DAY_MS,
  );
  return diffDays >= 7 - startDay;
}

function buildSlot(
  tanggalMulai: string,
  tanggalSelesai: string,
  waktuMulai: string,
  waktuSelesai: string,
): Slot {
  if (!isValidDate(tanggalMulai) || !isValidDate(tanggalSelesai)) {
    throw new BadRequestException(AVAILABILITY_MESSAGES.invalidDate);
  }
  if (tanggalSelesai < tanggalMulai) {
    throw new BadRequestException(AVAILABILITY_MESSAGES.invalidDateRange);
  }
  // Zero-padded HH:mm strings compare correctly as text.
  if (waktuSelesai <= waktuMulai) {
    throw new BadRequestException(AVAILABILITY_MESSAGES.invalidTimeRange);
  }
  const startInstant = toJakartaInstant(tanggalMulai, waktuMulai);
  const endInstant = toJakartaInstant(tanggalMulai, waktuSelesai);
  if (
    hasSundayInRange(tanggalMulai, tanggalSelesai) ||
    !isWithinOperationalHours(tanggalMulai, startInstant, endInstant)
  ) {
    throw new BadRequestException(AVAILABILITY_MESSAGES.outsideOperationalSchedule);
  }
  return { tanggalMulai, tanggalSelesai, waktuMulai, waktuSelesai };
}

/**
 * Two entries of the same staff clash when their date ranges (inclusive) and
 * their daily hours (half-open) both overlap. Other staff are never compared.
 */
function assertNoOverlap(existing: AvailabilityView[], slot: Slot, excludeId?: number) {
  const clash = existing.some(
    (e) =>
      e.id !== excludeId &&
      e.tanggalMulai <= slot.tanggalSelesai &&
      slot.tanggalMulai <= e.tanggalSelesai &&
      e.waktuMulai < slot.waktuSelesai &&
      slot.waktuMulai < e.waktuSelesai,
  );
  if (clash) throw new ConflictException(AVAILABILITY_MESSAGES.overlap);
}
