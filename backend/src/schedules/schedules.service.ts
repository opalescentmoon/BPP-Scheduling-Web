import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role, type User } from '../users/user.js';
import {
  formatJakartaTime,
  isAfterToday,
  isValidDate,
  toJakartaInstant,
} from './schedule-rules.js';
import type {
  CreateScheduleDto,
  ListSchedulesQueryDto,
  UpdateScheduleDto,
} from './schedules.dto.js';
import {
  type ConflictQuery,
  type ScheduleTx,
  type ScheduleWrite,
  SchedulesRepository,
} from './schedules.repository.js';
import type { ScheduleConflict, ScheduleView } from './schedules.types.js';

export const SCHEDULE_MESSAGES = {
  notFound: 'Jadwal tidak ditemukan',
  professionNotFound: 'Psikolog/Terapis tidak ditemukan',
  roomNotFound: 'Ruangan tidak ditemukan',
  serviceNotFound: 'Layanan tidak ditemukan',
  invalidDate: 'Tanggal tidak valid',
  invalidRange: 'Jam mulai harus lebih awal dari jam selesai',
  sameDayCreate:
    'Jadwal hanya dapat dibuat untuk tanggal setelah hari ini (WIB). Hari-H dan tanggal yang sudah lewat tidak diperbolehkan.',
  sameDayMoveTo:
    'Jadwal tidak dapat dipindahkan ke hari ini (hari-H) atau tanggal yang sudah lewat.',
  sameDayEdit:
    'Jadwal yang jatuh pada hari ini (hari-H) atau yang sudah lewat tidak dapat diubah.',
  sameDayDelete:
    'Jadwal yang jatuh pada hari ini (hari-H) atau yang sudah lewat tidak dapat dibatalkan.',
  statusTooEarly:
    'Status sesi hanya dapat diubah pada hari-H atau setelah tanggal jadwal.',
  hasLogs: 'Jadwal tidak dapat dihapus karena sudah memiliki riwayat perubahan.',
} as const;

@Injectable()
export class SchedulesService {
  constructor(private readonly repository: SchedulesRepository) {}

  /** ADMIN and OWNER see every schedule; STAFF only the ones assigned to their profession. */
  async list(user: User, query: ListSchedulesQueryDto): Promise<ScheduleView[]> {
    if (user.role === Role.STAFF) {
      const professionId = user.profession?.id;
      if (professionId === undefined) return [];
      return this.repository.list({ from: query.from, to: query.to, professionId });
    }
    return this.repository.list({ from: query.from, to: query.to });
  }

  async findOne(user: User, id: number): Promise<ScheduleView> {
    const view = await this.repository.findView(id);
    if (!view || !canSee(user, view)) {
      throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
    }
    return view;
  }

  async create(dto: CreateScheduleDto): Promise<ScheduleView> {
    const slot = buildSlot(dto.tanggal, dto.waktuMulai, dto.waktuSelesai);
    if (!isAfterToday(slot.tanggal)) {
      throw new BadRequestException(SCHEDULE_MESSAGES.sameDayCreate);
    }

    return this.repository.transaction(async (tx) => {
      await lockResources(tx, dto.professionId, dto.roomId);
      await assertServiceExists(tx, dto.serviceId);
      await assertNoConflicts(tx, {
        ...slot,
        professionId: dto.professionId,
        roomId: dto.roomId,
      });

      const clientId = await tx.findOrCreateClientId(dto.clientName);
      const id = await tx.insert({
        clientId,
        professionId: dto.professionId,
        roomId: dto.roomId,
        serviceId: dto.serviceId,
        ...slot,
      });
      return (await tx.findView(id))!;
    });
  }

  async update(id: number, dto: UpdateScheduleDto): Promise<ScheduleView> {
    return this.repository.transaction(async (tx) => {
      const existing = await tx.lockSchedule(id);
      if (!existing) {
        throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
      }
      if (!isAfterToday(existing.tanggal)) {
        throw new BadRequestException(SCHEDULE_MESSAGES.sameDayEdit);
      }

      const slot = buildSlot(
        dto.tanggal ?? existing.tanggal,
        dto.waktuMulai ?? formatJakartaTime(existing.waktuMulai),
        dto.waktuSelesai ?? formatJakartaTime(existing.waktuSelesai),
      );
      if (!isAfterToday(slot.tanggal)) {
        throw new BadRequestException(SCHEDULE_MESSAGES.sameDayMoveTo);
      }

      const professionId = dto.professionId ?? existing.professionId;
      const roomId = dto.roomId ?? existing.roomId;
      await lockResources(tx, professionId, roomId);
      if (dto.serviceId !== undefined) {
        await assertServiceExists(tx, dto.serviceId);
      }
      await assertNoConflicts(tx, { ...slot, professionId, roomId, excludeId: id });

      const data: Partial<ScheduleWrite> = { ...slot, professionId, roomId };
      if (dto.serviceId !== undefined) data.serviceId = dto.serviceId;
      if (dto.clientName !== undefined) {
        data.clientId = await tx.findOrCreateClientId(dto.clientName);
      }
      await tx.update(id, data);
      return (await tx.findView(id))!;
    });
  }

  /**
   * Marks a session done / not done. Allowed only once the session's day has
   * come, so it is deliberately exempt from the same-day edit rule.
   */
  async updateStatus(id: number, status: boolean): Promise<ScheduleView> {
    return this.repository.transaction(async (tx) => {
      const existing = await tx.lockSchedule(id);
      if (!existing) {
        throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
      }
      if (isAfterToday(existing.tanggal)) {
        throw new BadRequestException(SCHEDULE_MESSAGES.statusTooEarly);
      }
      await tx.updateStatus(id, status);
      return (await tx.findView(id))!;
    });
  }

  async remove(id: number): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const existing = await tx.lockSchedule(id);
      if (!existing) {
        throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
      }
      if (!isAfterToday(existing.tanggal)) {
        throw new BadRequestException(SCHEDULE_MESSAGES.sameDayDelete);
      }
      try {
        await tx.delete(id);
      } catch (error) {
        if (isForeignKeyViolation(error)) {
          throw new ConflictException(SCHEDULE_MESSAGES.hasLogs);
        }
        throw error;
      }
    });
  }
}

function canSee(user: User, view: ScheduleView): boolean {
  if (user.role !== Role.STAFF) return true;
  return user.profession?.id === view.professionId;
}

function buildSlot(tanggal: string, mulai: string, selesai: string) {
  if (!isValidDate(tanggal)) {
    throw new BadRequestException(SCHEDULE_MESSAGES.invalidDate);
  }
  const waktuMulai = toJakartaInstant(tanggal, mulai);
  const waktuSelesai = toJakartaInstant(tanggal, selesai);
  if (
    Number.isNaN(waktuMulai.getTime()) ||
    Number.isNaN(waktuSelesai.getTime()) ||
    waktuSelesai <= waktuMulai
  ) {
    throw new BadRequestException(SCHEDULE_MESSAGES.invalidRange);
  }
  return { tanggal, waktuMulai, waktuSelesai };
}

/**
 * Row-locks the profession and the room for the rest of the transaction.
 * A concurrent booking for either one waits here until this transaction ends,
 * so its conflict check sees the row this one inserts. Always profession first,
 * then room, so two transactions can never wait on each other.
 */
async function lockResources(tx: ScheduleTx, professionId: number, roomId: number) {
  if (!(await tx.lockProfession(professionId))) {
    throw new NotFoundException(SCHEDULE_MESSAGES.professionNotFound);
  }
  if (!(await tx.lockRoom(roomId))) {
    throw new NotFoundException(SCHEDULE_MESSAGES.roomNotFound);
  }
}

async function assertServiceExists(tx: ScheduleTx, serviceId: number) {
  if (!(await tx.serviceExists(serviceId))) {
    throw new NotFoundException(SCHEDULE_MESSAGES.serviceNotFound);
  }
}

async function assertNoConflicts(tx: ScheduleTx, query: ConflictQuery) {
  const clashes = await tx.findConflicts(query);
  if (clashes.length === 0) return;

  const conflicts: ScheduleConflict[] = clashes.map((c) => ({
    id: c.id,
    bentrok: [
      ...(c.professionId === query.professionId ? (['PSIKOLOG_TERAPIS'] as const) : []),
      ...(c.roomId === query.roomId ? (['RUANGAN'] as const) : []),
    ],
    klien: c.client.nama,
    psikologTerapis: c.profession.nama,
    ruangan: c.room.namaRuangan,
    tanggal: c.tanggal,
    waktuMulai: c.waktuMulai,
    waktuSelesai: c.waktuSelesai,
  }));

  const details = conflicts
    .map((c) => {
      const reasons = c.bentrok
        .map((b) => (b === 'RUANGAN' ? `ruangan ${c.ruangan}` : c.psikologTerapis))
        .join(' & ');
      return `${c.waktuMulai}-${c.waktuSelesai} WIB (Klien ${c.klien}, ${reasons} sudah terpakai)`;
    })
    .join('; ');

  throw new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    message: `Jadwal bentrok dengan ${conflicts.length} jadwal lain pada ${query.tanggal}: ${details}`,
    conflicts,
  });
}

function isForeignKeyViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    const candidate = current as { code?: unknown; sqlState?: unknown; cause?: unknown };
    if (candidate.sqlState === '23503' || candidate.code === '23503') return true;
    current = candidate.cause;
  }
  return false;
}
