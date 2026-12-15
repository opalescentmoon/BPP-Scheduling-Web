import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Role, type User } from '../users/user.js';
import {
  buildScheduleLogSnapshot,
  formatJakartaTime,
  isAfterToday,
  isOperationalDay,
  isSlotWithinAvailability,
  isValidDate,
  isWithinOperationalHours,
  type ScheduleLogSnapshotMeta,
  toJakartaInstant,
} from './schedule-rules.js';
import { SessionAutoCompleteService } from './session-auto-complete.service.js';
import type {
  CreateScheduleDto,
  ListScheduleHistoryQueryDto,
  ListSchedulesQueryDto,
  UpdateScheduleDto,
} from './schedules.dto.js';
import {
  type ConflictQuery,
  type ScheduleTx,
  type ScheduleWrite,
  SchedulesRepository,
} from './schedules.repository.js';
import type {
  ScheduleConflict,
  ScheduleHistoryResponse,
  ScheduleStatus,
  ScheduleView,
} from './schedules.types.js';

export const SCHEDULE_MESSAGES = {
  notFound: 'Jadwal tidak ditemukan',
  professionNotFound: 'Psikolog/Terapis tidak ditemukan',
  professionInactive:
    'Psikolog/Terapis sudah nonaktif dan tidak dapat dijadwalkan',
  roomNotFound: 'Ruangan tidak ditemukan',
  roomInactive: 'Ruangan sedang nonaktif dan tidak dapat dipakai untuk jadwal',
  outsideAvailability:
    'Jam layanan harus berada dalam jadwal ketersediaan Psikolog/Terapis pada tanggal tersebut.',
  serviceNotFound: 'Layanan tidak ditemukan',
  invalidDate: 'Tanggal tidak valid',
  invalidRange: 'Jam mulai harus lebih awal dari jam selesai',
  outsideOperationalSchedule:
    'Jadwal layanan hanya dapat disimpan pada hari operasional biro (Senin–Sabtu, pukul 09.00–16.00 WIB).',
  sameDayCreate:
    'Jadwal hanya dapat dibuat untuk tanggal setelah hari ini (WIB). Hari-H dan tanggal yang sudah lewat tidak diperbolehkan.',
  sameDayMoveTo:
    'Jadwal tidak dapat dipindahkan ke hari ini (hari-H) atau tanggal yang sudah lewat.',
  sameDayEdit:
    'Jadwal yang jatuh pada hari ini (hari-H) atau yang sudah lewat tidak dapat diubah.',
  sameDayDelete:
    'Jadwal yang jatuh pada hari ini (hari-H) atau yang sudah lewat tidak dapat dibatalkan.',
  statusUnchanged: 'Status jadwal sudah sama dengan status saat ini.',
  statusTransitionForbidden:
    'Perubahan status jadwal tersebut tidak diperbolehkan.',
  statusCorrectionAdminOnly:
    'Koreksi status dari Selesai hanya dapat dilakukan oleh Admin.',
  hasLogs: 'Jadwal tidak dapat dihapus karena sudah memiliki riwayat perubahan.',
  invalidDateRange: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
  historyForbidden: 'Anda hanya dapat melihat riwayat pelayanan milik sendiri',
} as const;

@Injectable()
export class SchedulesService {
  constructor(
    private readonly repository: SchedulesRepository,
    @Optional()
    private readonly autoCompleteService?: SessionAutoCompleteService,
  ) {}

  /** ADMIN and OWNER see every schedule; STAFF only the ones assigned to their profession. */
  async list(user: User, query: ListSchedulesQueryDto): Promise<ScheduleView[]> {
    await this.autoCompleteService?.syncIfStale();
    if (user.role === Role.STAFF) {
      const professionId = user.profession?.id;
      if (professionId === undefined) return [];
      return this.repository.list({
        from: query.from,
        to: query.to,
        professionId,
        status: query.status,
      });
    }
    return this.repository.list({
      from: query.from,
      to: query.to,
      status: query.status,
    });
  }

  /**
   * Session history: sessions that have reached a terminal status
   * (`COMPLETED`, `CANCELLED`, `NO_SHOW`) OR whose `waktuSelesai < now` (WIB).
   * ADMIN & OWNER can inspect all staff or filter by `staffId`.
   * STAFF are locked to their own profession and get 403 if requesting another staff's `staffId`.
   */
  async listHistory(
    user: User,
    query: ListScheduleHistoryQueryDto,
  ): Promise<ScheduleHistoryResponse> {
    if (query.from !== undefined && !isValidDate(query.from)) {
      throw new BadRequestException(SCHEDULE_MESSAGES.invalidDate);
    }
    if (query.to !== undefined && !isValidDate(query.to)) {
      throw new BadRequestException(SCHEDULE_MESSAGES.invalidDate);
    }
    if (query.from !== undefined && query.to !== undefined && query.to < query.from) {
      throw new BadRequestException(SCHEDULE_MESSAGES.invalidDateRange);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    let professionId: number | undefined;
    if (user.role === Role.STAFF) {
      const ownProfessionId = user.profession?.id;
      if (query.staffId !== undefined && query.staffId !== ownProfessionId) {
        throw new ForbiddenException(SCHEDULE_MESSAGES.historyForbidden);
      }
      if (ownProfessionId === undefined) {
        return {
          items: [],
          meta: { page, limit, total: 0, totalPages: 0 },
        };
      }
      professionId = ownProfessionId;
    } else {
      professionId = query.staffId;
    }

    await this.autoCompleteService?.syncIfStale();

    const { items, total } = await this.repository.listHistory({
      before: new Date(),
      professionId,
      from: query.from,
      to: query.to,
      status: query.status,
      page,
      limit,
    });

    return {
      items: items.map((item) => ({
        ...item,
        sessionStatus: item.status,
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(user: User, id: number): Promise<ScheduleView> {
    await this.autoCompleteService?.syncIfStale();
    const view = await this.repository.findView(id);
    if (!view || !canSee(user, view)) {
      throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
    }
    return view;
  }

  /** `actor` is the Admin making the change; when given, the change is written to the audit log. */
  async create(dto: CreateScheduleDto, actor?: User): Promise<ScheduleView> {
    const slot = buildSlot(dto.tanggal, dto.waktuMulai, dto.waktuSelesai);
    if (!isAfterToday(slot.tanggal)) {
      throw new BadRequestException(SCHEDULE_MESSAGES.sameDayCreate);
    }
    assertOperationalSlot(slot);

    return this.repository.transaction(async (tx) => {
      await lockResources(tx, dto.professionId, dto.roomId, { checkRoom: true });
      await assertWithinAvailability(tx, dto.professionId, slot);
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
      const created = (await tx.findView(id))!;
      if (actor) await logChange(tx, actor, 'CREATED', null, created);
      return created;
    });
  }

  async update(id: number, dto: UpdateScheduleDto, actor?: User): Promise<ScheduleView> {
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
      assertOperationalSlot(slot);

      const professionId = dto.professionId ?? existing.professionId;
      const roomId = dto.roomId ?? existing.roomId;
      // Only re-validate what the admin is changing, so a schedule whose room was
      // deactivated (or whose availability was edited) later stays editable.
      await lockResources(tx, professionId, roomId, {
        checkRoom: roomId !== existing.roomId,
      });
      const slotChanged =
        professionId !== existing.professionId ||
        slot.tanggal !== existing.tanggal ||
        slot.waktuMulai.getTime() !== existing.waktuMulai.getTime() ||
        slot.waktuSelesai.getTime() !== existing.waktuSelesai.getTime();
      if (slotChanged) await assertWithinAvailability(tx, professionId, slot);
      if (dto.serviceId !== undefined) {
        await assertServiceExists(tx, dto.serviceId);
      }
      await assertNoConflicts(tx, { ...slot, professionId, roomId, excludeId: id });

      const data: Partial<ScheduleWrite> = { ...slot, professionId, roomId };
      if (dto.serviceId !== undefined) data.serviceId = dto.serviceId;
      if (dto.clientName !== undefined) {
        data.clientId = await tx.findOrCreateClientId(dto.clientName);
      }
      const before = actor ? await tx.findView(id) : null;
      await tx.update(id, data);
      const updated = (await tx.findView(id))!;
      if (actor) await logChange(tx, actor, 'UPDATED', before, updated);
      return updated;
    });
  }

  /**
   * Manually updates a schedule's status with strict transition validation
   * and atomic audit logging (`source: "MANUAL"`).
   * - `SCHEDULED` -> `COMPLETED` | `CANCELLED` | `NO_SHOW` (at any time)
   * - `COMPLETED` -> `CANCELLED` | `NO_SHOW` (Admin correction only)
   */
  async updateStatus(
    id: number,
    nextStatus: ScheduleStatus,
    actor: User,
  ): Promise<ScheduleView> {
    return this.repository.transaction(async (tx) => {
      const existing = await tx.lockSchedule(id);
      if (!existing) {
        throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
      }

      assertStatusTransitionAllowed(existing.status, nextStatus, actor);

      const before = await tx.findView(id);
      await tx.updateStatus(id, nextStatus);
      const updated = (await tx.findView(id))!;
      await logChange(tx, actor, 'STATUS_UPDATED', before, updated, {
        source: 'MANUAL',
        statusBefore: existing.status,
        statusAfter: nextStatus,
      });
      return updated;
    });
  }

  async remove(id: number, actor?: User): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const existing = await tx.lockSchedule(id);
      if (!existing) {
        throw new NotFoundException(SCHEDULE_MESSAGES.notFound);
      }
      if (!isAfterToday(existing.tanggal)) {
        throw new BadRequestException(SCHEDULE_MESSAGES.sameDayDelete);
      }
      const before = actor ? await tx.findView(id) : null;
      try {
        await tx.delete(id);
        if (actor && before) await logChange(tx, actor, 'DELETED', before, null);
      } catch (error) {
        if (isForeignKeyViolation(error)) {
          throw new ConflictException(SCHEDULE_MESSAGES.hasLogs);
        }
        throw error;
      }
    });
  }
}

/** Records an Admin's create/update/status-update/delete in the same transaction as the change. */
async function logChange(
  tx: ScheduleTx,
  actor: User,
  aktivitas: 'CREATED' | 'UPDATED' | 'DELETED' | 'STATUS_UPDATED',
  before: ScheduleView | null,
  after: ScheduleView | null,
  meta?: Omit<ScheduleLogSnapshotMeta, 'actorRole'>,
) {
  const subject = after ?? before;
  if (!subject) return;
  const fullMeta: ScheduleLogSnapshotMeta | undefined = meta
    ? { ...meta, actorRole: actor.role }
    : undefined;
  await tx.insertLog({
    scheduleId: subject.id,
    // The profession the schedule belonged to afterwards; for a move, the old staff also needs to see it.
    professionId: subject.professionId,
    userId: actor.id,
    actorType: 'USER',
    aktivitas,
    dataSebelum: buildScheduleLogSnapshot(before, fullMeta),
    dataSesudah: buildScheduleLogSnapshot(after, fullMeta),
  });
}

function assertStatusTransitionAllowed(
  currentStatus: ScheduleStatus,
  nextStatus: ScheduleStatus,
  actor: User,
) {
  if (currentStatus === nextStatus) {
    throw new BadRequestException(SCHEDULE_MESSAGES.statusUnchanged);
  }

  if (currentStatus === 'SCHEDULED') {
    if (
      nextStatus === 'COMPLETED' ||
      nextStatus === 'CANCELLED' ||
      nextStatus === 'NO_SHOW'
    ) {
      return;
    }
    throw new BadRequestException(SCHEDULE_MESSAGES.statusTransitionForbidden);
  }

  if (currentStatus === 'COMPLETED') {
    if (actor.role !== Role.ADMIN) {
      throw new ForbiddenException(SCHEDULE_MESSAGES.statusCorrectionAdminOnly);
    }
    if (nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW') {
      return;
    }
    throw new BadRequestException(SCHEDULE_MESSAGES.statusTransitionForbidden);
  }

  // CANCELLED and NO_SHOW are terminal states
  throw new BadRequestException(SCHEDULE_MESSAGES.statusTransitionForbidden);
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

function assertOperationalSlot(slot: {
  tanggal: string;
  waktuMulai: Date;
  waktuSelesai: Date;
}) {
  if (
    !isOperationalDay(slot.tanggal) ||
    !isWithinOperationalHours(slot.tanggal, slot.waktuMulai, slot.waktuSelesai)
  ) {
    throw new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule);
  }
}

/**
 * Row-locks the profession and the room for the rest of the transaction.
 * A concurrent booking for either one waits here until this transaction ends,
 * so its conflict check sees the row this one inserts. Always profession first,
 * then room, so two transactions can never wait on each other.
 */
async function lockResources(
  tx: ScheduleTx,
  professionId: number,
  roomId: number,
  options: { checkRoom: boolean },
) {
  if (!(await tx.lockProfession(professionId))) {
    throw new NotFoundException(SCHEDULE_MESSAGES.professionNotFound);
  }
  if (tx.isProfessionActive && !(await tx.isProfessionActive(professionId))) {
    throw new BadRequestException(SCHEDULE_MESSAGES.professionInactive);
  }
  if (!(await tx.lockRoom(roomId))) {
    throw new NotFoundException(SCHEDULE_MESSAGES.roomNotFound);
  }
  if (options.checkRoom && tx.isRoomActive && !(await tx.isRoomActive(roomId))) {
    throw new BadRequestException(SCHEDULE_MESSAGES.roomInactive);
  }
}

/** The slot must fit inside one "Tersedia" availability entry of the profession. */
async function assertWithinAvailability(
  tx: ScheduleTx,
  professionId: number,
  slot: { tanggal: string; waktuMulai: Date; waktuSelesai: Date },
) {
  if (!tx.listAvailabilityWindows) return;
  const windows = await tx.listAvailabilityWindows(professionId);
  if (
    !isSlotWithinAvailability(
      slot.tanggal,
      formatJakartaTime(slot.waktuMulai),
      formatJakartaTime(slot.waktuSelesai),
      windows,
    )
  ) {
    throw new BadRequestException(SCHEDULE_MESSAGES.outsideAvailability);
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
