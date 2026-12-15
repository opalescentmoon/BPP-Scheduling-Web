import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { Role, type User } from '../users/user.js';
import {
  formatJakartaTime,
  rangesOverlap,
  toJakartaInstant,
} from './schedule-rules.js';
import type { CreateScheduleDto } from './schedules.dto.js';
import type {
  HistoryFilter,
  ScheduleLogWrite,
  ScheduleRow,
  ScheduleTx,
  SchedulesRepository,
} from './schedules.repository.js';
import type { AvailabilityWindow } from './schedule-rules.js';
import { SCHEDULE_MESSAGES, SchedulesService } from './schedules.service.js';
import type { ScheduleStatus, ScheduleView } from './schedules.types.js';

// "Now" for every test: 2027-01-10 09:00 WIB. Hari-H = 2027-01-10.
const NOW = new Date('2027-01-10T02:00:00Z');
const TODAY = '2027-01-10';
const TOMORROW = '2027-01-11';
const SATURDAY = '2027-01-16';
const NEXT_SUNDAY = '2027-01-17';
const YESTERDAY = '2027-01-09';

/** Minimal async mutex: the stand-in for a Postgres row lock. */
class Mutex {
  private tail: Promise<void> = Promise.resolve();
  acquire(): Promise<() => void> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => (release = resolve));
    const ready = this.tail.then(() => release);
    this.tail = this.tail.then(() => next);
    return ready;
  }
}

/**
 * In-memory repository with transaction semantics close to Postgres READ COMMITTED:
 * writes are only visible to others after commit, row locks are held until the
 * transaction ends, and every await yields so concurrent transactions interleave.
 */
class FakeSchedulesRepository {
  schedules = new Map<number, ScheduleRow>();
  logs: ScheduleLogWrite[] = [];
  clients = new Map<number, string>([[1, 'Andi']]);
  professions = new Map<number, string>([
    [1, 'Budi, M.Psi.'],
    [2, 'Rina, S.Psi.'],
    [3, 'Nonaktif, M.Psi.'],
  ]);
  inactiveProfessions = new Set<number>([3]);
  rooms = new Map<number, string>([
    [1, 'Ruang 1'],
    [2, 'Ruang 2'],
  ]);
  inactiveRooms = new Set<number>();
  /** Per-profession availability; professions without an entry are open 09:00-16:00 all of 2027. */
  availability = new Map<number, AvailabilityWindow[]>();
  services = new Set([1]);
  private locks = new Map<string, Mutex>();
  private nextId = 100;

  seed(row: Omit<ScheduleRow, 'waktuMulai' | 'waktuSelesai' | 'status'> & {
    mulai: string;
    selesai: string;
    status?: ScheduleStatus;
  }) {
    this.schedules.set(row.id, {
      id: row.id,
      clientId: row.clientId,
      professionId: row.professionId,
      roomId: row.roomId,
      serviceId: row.serviceId,
      tanggal: row.tanggal,
      waktuMulai: toJakartaInstant(row.tanggal, row.mulai),
      waktuSelesai: toJakartaInstant(row.tanggal, row.selesai),
      status: row.status ?? 'SCHEDULED',
    });
  }

  list = vi.fn(async (filter: { professionId?: number; status?: ScheduleStatus }) =>
    [...this.schedules.values()]
      .filter((s) => filter.professionId === undefined || s.professionId === filter.professionId)
      .filter((s) => filter.status === undefined || s.status === filter.status)
      .map((s) => this.view(s)),
  );

  listHistory = vi.fn(async (filter: HistoryFilter) => {
    const matched = [...this.schedules.values()]
      .filter(
        (s) =>
          s.waktuSelesai < filter.before ||
          s.status === 'COMPLETED' ||
          s.status === 'CANCELLED' ||
          s.status === 'NO_SHOW',
      )
      .filter((s) => filter.professionId === undefined || s.professionId === filter.professionId)
      .filter((s) => filter.from === undefined || s.tanggal >= filter.from)
      .filter((s) => filter.to === undefined || s.tanggal <= filter.to)
      .filter((s) => filter.status === undefined || s.status === filter.status)
      .sort((a, b) => {
        if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
        const endDiff = b.waktuSelesai.getTime() - a.waktuSelesai.getTime();
        if (endDiff !== 0) return endDiff;
        return b.id - a.id;
      });
    const offset = (filter.page - 1) * filter.limit;
    return {
      items: matched.slice(offset, offset + filter.limit).map((s) => this.view(s)),
      total: matched.length,
    };
  });

  findView = vi.fn(async (id: number) => {
    const row = this.schedules.get(id);
    return row ? this.view(row) : null;
  });

  async transaction<T>(fn: (tx: ScheduleTx) => Promise<T>): Promise<T> {
    const held: (() => void)[] = [];
    const pending = new Map<number, ScheduleRow | null>();
    const lock = async (key: string) => {
      let mutex = this.locks.get(key);
      if (!mutex) this.locks.set(key, (mutex = new Mutex()));
      held.push(await mutex.acquire());
    };
    const yieldTick = () => new Promise((r) => setTimeout(r, 0));
    const visible = () => {
      const merged = new Map(this.schedules);
      for (const [id, row] of pending) {
        if (row) merged.set(id, row);
        else merged.delete(id);
      }
      return merged;
    };

    const tx: ScheduleTx = {
      lockProfession: async (id) => {
        if (!this.professions.has(id)) return false;
        await lock(`profession:${id}`);
        return true;
      },
      isProfessionActive: async (id) => !this.inactiveProfessions.has(id),
      lockRoom: async (id) => {
        if (!this.rooms.has(id)) return false;
        await lock(`room:${id}`);
        return true;
      },
      isRoomActive: async (id) => !this.inactiveRooms.has(id),
      listAvailabilityWindows: async (id) =>
        this.availability.get(id) ?? [
          {
            tanggalMulai: '2027-01-01',
            tanggalSelesai: '2027-12-31',
            waktuMulai: '09:00',
            waktuSelesai: '16:00',
            status: true,
          },
        ],
      serviceExists: async (id) => this.services.has(id),
      lockSchedule: async (id) => {
        await lock(`schedule:${id}`);
        return visible().get(id) ?? null;
      },
      findConflicts: async (q) => {
        await yieldTick();
        return [...visible().values()]
          .filter(
            (s) =>
              s.id !== q.excludeId &&
              s.status !== 'CANCELLED' &&
              s.status !== 'NO_SHOW' &&
              s.tanggal === q.tanggal &&
              (s.professionId === q.professionId || s.roomId === q.roomId) &&
              rangesOverlap(q.waktuMulai, q.waktuSelesai, s.waktuMulai, s.waktuSelesai),
          )
          .map((s) => this.view(s));
      },
      findOrCreateClientId: async (nama) => {
        for (const [id, name] of this.clients) if (name === nama) return id;
        const id = this.clients.size + 1;
        this.clients.set(id, nama);
        return id;
      },
      insert: async (data) => {
        await yieldTick();
        const id = this.nextId++;
        pending.set(id, { id, ...data, status: 'SCHEDULED' });
        return id;
      },
      update: async (id, data) => {
        pending.set(id, { ...visible().get(id)!, ...data });
      },
      updateStatus: async (id, status) => {
        pending.set(id, { ...visible().get(id)!, status });
      },
      delete: async (id) => {
        pending.set(id, null);
      },
      findView: async (id) => {
        const row = visible().get(id);
        return row ? this.view(row) : null;
      },
      insertLog: async (entry) => {
        this.logs.push(entry);
      },
    };

    try {
      const result = await fn(tx);
      for (const [id, row] of pending) {
        if (row) this.schedules.set(id, row);
        else this.schedules.delete(id);
      }
      return result;
    } finally {
      held.reverse().forEach((release) => release());
    }
  }

  private view(s: ScheduleRow): ScheduleView {
    return {
      ...s,
      waktuMulai: formatJakartaTime(s.waktuMulai),
      waktuSelesai: formatJakartaTime(s.waktuSelesai),
      client: { id: s.clientId, kodeKlien: `#${s.clientId}`, nama: this.clients.get(s.clientId)! },
      profession: {
        id: s.professionId,
        userId: s.professionId + 10,
        nama: this.professions.get(s.professionId)!,
        jenisProfesi: 'PSIKOLOG',
        bidangKeahlian: null,
      },
      room: { id: s.roomId, namaRuangan: this.rooms.get(s.roomId)!, status: true },
      service: { id: s.serviceId, namaLayanan: 'Konseling', deskripsi: '' },
    };
  }
}

const makeUser = (role: User['role'], professionId?: number): User => ({
  id: 1,
  username: role.toLowerCase(),
  nik: '3201012345678901',
  email: `${role.toLowerCase()}@bpp.test`,
  nama: role,
  role,
  isActive: true,
  profession:
    professionId === undefined
      ? null
      : { id: professionId, jenisProfesi: 'PSIKOLOG', bidangKeahlian: null },
});

const createDto = (overrides: Partial<CreateScheduleDto> = {}): CreateScheduleDto => ({
  clientName: 'Faris',
  professionId: 1,
  roomId: 1,
  serviceId: 1,
  tanggal: TOMORROW,
  waktuMulai: '09:00',
  waktuSelesai: '10:00',
  ...overrides,
});

describe('SchedulesService', () => {
  let repo: FakeSchedulesRepository;
  let service: SchedulesService;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    repo = new FakeSchedulesRepository();
    service = new SchedulesService(repo as unknown as SchedulesRepository);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('create — same-day restriction', () => {
    it('creates a schedule for tomorrow (WIB) with default SCHEDULED status', async () => {
      const created = await service.create(createDto());
      expect(created).toMatchObject({
        tanggal: TOMORROW,
        waktuMulai: '09:00',
        waktuSelesai: '10:00',
        status: 'SCHEDULED',
        client: { nama: 'Faris' },
      });
      expect(repo.schedules.size).toBe(1);
    });

    it.each([
      ['today (hari-H)', TODAY],
      ['yesterday', YESTERDAY],
    ])('rejects %s with 400', async (_label, tanggal) => {
      await expect(service.create(createDto({ tanggal }))).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.sameDayCreate),
      );
      expect(repo.schedules.size).toBe(0);
    });

    it('rejects hari-H even when UTC is still on the previous day', async () => {
      // 2027-01-09 23:30 UTC = 2027-01-10 06:30 WIB: "2027-01-10" is hari-H.
      vi.setSystemTime(new Date('2027-01-09T23:30:00Z'));
      await expect(service.create(createDto({ tanggal: '2027-01-10' }))).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects an end time not after the start time', async () => {
      await expect(
        service.create(createDto({ waktuMulai: '10:00', waktuSelesai: '10:00' })),
      ).rejects.toThrow(new BadRequestException(SCHEDULE_MESSAGES.invalidRange));
    });

    it('rejects unknown profession, room and service with 404', async () => {
      await expect(service.create(createDto({ professionId: 99 }))).rejects.toThrow(NotFoundException);
      await expect(service.create(createDto({ roomId: 99 }))).rejects.toThrow(NotFoundException);
      await expect(service.create(createDto({ serviceId: 99 }))).rejects.toThrow(NotFoundException);
    });
  });

  describe('create — bureau operational schedule (Senin–Sabtu, 09:00–16:00 WIB)', () => {
    it('rejects Sunday 10:00–11:00 WIB with 400', async () => {
      await expect(
        service.create(
          createDto({
            tanggal: NEXT_SUNDAY,
            waktuMulai: '10:00',
            waktuSelesai: '11:00',
          }),
        ),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );
      expect(repo.schedules.size).toBe(0);
    });

    it.each([
      ['Senin 08:30–09:30 WIB (sebelum jam buka)', TOMORROW, '08:30', '09:30'],
      ['Sabtu 08:30–09:30 WIB (sebelum jam buka)', SATURDAY, '08:30', '09:30'],
      ['Senin 15:30–16:30 WIB (melewati jam tutup)', TOMORROW, '15:30', '16:30'],
      ['Sabtu 15:30–16:30 WIB (melewati jam tutup)', SATURDAY, '15:30', '16:30'],
    ])('rejects %s with 400', async (_label, tanggal, waktuMulai, waktuSelesai) => {
      await expect(
        service.create(createDto({ tanggal, waktuMulai, waktuSelesai })),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );
      expect(repo.schedules.size).toBe(0);
    });

    it.each([
      ['Senin 09:00–10:00 WIB', TOMORROW, '09:00', '10:00'],
      ['Senin 15:00–16:00 WIB', TOMORROW, '15:00', '16:00'],
      ['Sabtu 09:00–10:00 WIB', SATURDAY, '09:00', '10:00'],
      ['Sabtu 15:00–16:00 WIB', SATURDAY, '15:00', '16:00'],
    ])('allows %s', async (_label, tanggal, waktuMulai, waktuSelesai) => {
      const created = await service.create(
        createDto({ tanggal, waktuMulai, waktuSelesai }),
      );
      expect(created).toMatchObject({ tanggal, waktuMulai, waktuSelesai });
    });
  });

  describe('create — room and availability rules', () => {
    it('rejects an inactive room with 400', async () => {
      repo.inactiveRooms.add(2);
      await expect(service.create(createDto({ roomId: 2 }))).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.roomInactive),
      );
      expect(repo.schedules.size).toBe(0);
    });

    it('keeps an already-booked schedule editable after its room is deactivated', async () => {
      const created = await service.create(createDto());
      repo.inactiveRooms.add(1);
      await expect(
        service.update(created.id, { waktuSelesai: '11:00' }),
      ).resolves.toMatchObject({ waktuSelesai: '11:00' });
      await expect(service.update(created.id, { roomId: 1 })).resolves.toBeDefined();
    });

    it('rejects moving a schedule into an inactive room', async () => {
      const created = await service.create(createDto());
      repo.inactiveRooms.add(2);
      await expect(service.update(created.id, { roomId: 2 })).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.roomInactive),
      );
    });

    const window = (over: Partial<AvailabilityWindow>): AvailabilityWindow => ({
      tanggalMulai: TOMORROW,
      tanggalSelesai: TOMORROW,
      waktuMulai: '09:00',
      waktuSelesai: '12:00',
      status: true,
      ...over,
    });

    it('accepts a slot inside a Tersedia window', async () => {
      repo.availability.set(1, [window({})]);
      await expect(
        service.create(createDto({ waktuMulai: '10:00', waktuSelesai: '12:00' })),
      ).resolves.toBeDefined();
    });

    it.each([
      ['starts before the window', { waktuMulai: '09:30', waktuSelesai: '10:30' }],
      ['ends after the window', { waktuMulai: '11:00', waktuSelesai: '13:00' }],
    ])('rejects a slot that %s', async (_label, times) => {
      repo.availability.set(1, [window({ waktuMulai: '10:00', waktuSelesai: '12:00' })]);
      await expect(service.create(createDto(times))).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideAvailability),
      );
    });

    it('rejects a date with no availability and a Berhalangan window', async () => {
      repo.availability.set(1, [window({ tanggalMulai: '2027-02-01', tanggalSelesai: '2027-02-01' })]);
      await expect(service.create(createDto())).rejects.toThrow(
        BadRequestException,
      );
      repo.availability.set(1, [window({ status: false })]);
      await expect(service.create(createDto())).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects a slot overlapping a Berhalangan entry even inside a Tersedia window', async () => {
      repo.availability.set(1, [
        window({ waktuMulai: '09:00', waktuSelesai: '16:00' }),
        window({ waktuMulai: '10:00', waktuSelesai: '11:00', status: false }),
      ]);
      await expect(
        service.create(createDto({ waktuMulai: '10:30', waktuSelesai: '11:30' })),
      ).rejects.toThrow(new BadRequestException(SCHEDULE_MESSAGES.outsideAvailability));
      await expect(
        service.create(createDto({ waktuMulai: '11:00', waktuSelesai: '12:00' })),
      ).resolves.toBeDefined();
    });

    it('applies a multi-day window to every day of its range', async () => {
      repo.availability.set(1, [
        window({ tanggalMulai: '2027-01-11', tanggalSelesai: '2027-01-16' }),
      ]);
      await expect(
        service.create(createDto({ tanggal: '2027-01-15', waktuMulai: '10:00', waktuSelesai: '11:00' })),
      ).resolves.toBeDefined();
    });
  });

  describe('create — conflict prevention', () => {
    beforeEach(() => {
      repo.seed({
        id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TOMORROW, mulai: '09:00', selesai: '10:00',
      });
    });

    it('returns 409 with details when the same psikolog/terapis overlaps', async () => {
      const error = await service
        .create(createDto({ roomId: 2, waktuMulai: '09:30', waktuSelesai: '10:30' }))
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      const body = (error as ConflictException).getResponse() as {
        message: string;
        conflicts: unknown[];
      };
      expect(body.message).toContain('bentrok');
      expect(body.conflicts).toEqual([
        {
          id: 1,
          bentrok: ['PSIKOLOG_TERAPIS'],
          klien: 'Andi',
          psikologTerapis: 'Budi, M.Psi.',
          ruangan: 'Ruang 1',
          tanggal: TOMORROW,
          waktuMulai: '09:00',
          waktuSelesai: '10:00',
        },
      ]);
    });

    it('returns 409 when the same room overlaps with another psikolog', async () => {
      const error = await service
        .create(createDto({ professionId: 2, waktuMulai: '09:15', waktuSelesai: '09:45' }))
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect(
        ((error as ConflictException).getResponse() as { conflicts: { bentrok: string[] }[] })
          .conflicts[0].bentrok,
      ).toEqual(['RUANGAN']);
    });

    it('allows back-to-back sessions and a different psikolog in a different room', async () => {
      await expect(
        service.create(createDto({ waktuMulai: '10:00', waktuSelesai: '11:00' })),
      ).resolves.toBeDefined();
      await expect(
        service.create(createDto({ professionId: 2, roomId: 2, waktuMulai: '09:00', waktuSelesai: '10:00' })),
      ).resolves.toBeDefined();
    });

    it('allows the same slot on another day', async () => {
      await expect(
        service.create(createDto({ tanggal: '2027-01-12' })),
      ).resolves.toBeDefined();
    });

    it('ignores CANCELLED and NO_SHOW schedules when checking conflicts', async () => {
      repo.seed({
        id: 10, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: TOMORROW, mulai: '13:00', selesai: '14:00', status: 'CANCELLED',
      });
      repo.seed({
        id: 11, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: TOMORROW, mulai: '14:00', selesai: '15:00', status: 'NO_SHOW',
      });

      await expect(
        service.create(createDto({ professionId: 2, roomId: 2, waktuMulai: '13:00', waktuSelesai: '14:00' })),
      ).resolves.toBeDefined();
      await expect(
        service.create(createDto({ professionId: 2, roomId: 2, waktuMulai: '14:00', waktuSelesai: '15:00' })),
      ).resolves.toBeDefined();
    });
  });

  describe('create — concurrency', () => {
    it('lets only one of two simultaneous bookings for the same slot through', async () => {
      const results = await Promise.allSettled([
        service.create(createDto({ clientName: 'Faris' })),
        service.create(createDto({ clientName: 'Nadia', roomId: 2 })),
      ]);
      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);
      expect(repo.schedules.size).toBe(1);
    });
  });

  describe('update', () => {
    beforeEach(() => {
      repo.seed({
        id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TOMORROW, mulai: '09:00', selesai: '10:00',
      });
      repo.seed({
        id: 2, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: TOMORROW, mulai: '11:00', selesai: '12:00',
      });
      repo.seed({
        id: 3, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TODAY, mulai: '13:00', selesai: '14:00',
      });
    });

    it('excludes the schedule being edited from the conflict check', async () => {
      const updated = await service.update(1, { waktuMulai: '09:30', waktuSelesai: '10:30' });
      expect(updated).toMatchObject({ id: 1, waktuMulai: '09:30', waktuSelesai: '10:30' });
    });

    it('returns 409 when moved onto another schedule', async () => {
      await expect(
        service.update(1, { roomId: 2, waktuMulai: '11:30', waktuSelesai: '12:30' }),
      ).rejects.toThrow(ConflictException);
      expect(repo.schedules.get(1)?.roomId).toBe(1);
    });

    it('rejects moving a schedule to hari-H or the past', async () => {
      await expect(service.update(1, { tanggal: TODAY })).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.sameDayMoveTo),
      );
      await expect(service.update(1, { tanggal: YESTERDAY })).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.sameDayMoveTo),
      );
    });

    it('rejects editing a schedule that falls on hari-H, even to a future date', async () => {
      await expect(service.update(3, { tanggal: '2027-01-15' })).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.sameDayEdit),
      );
      expect(repo.schedules.get(3)?.tanggal).toBe(TODAY);
    });

    it('keeps the stored times when only the date changes', async () => {
      const moved = await service.update(1, { tanggal: '2027-01-12' });
      expect(moved).toMatchObject({ tanggal: '2027-01-12', waktuMulai: '09:00', waktuSelesai: '10:00' });
    });

    it('returns 404 for an unknown schedule', async () => {
      await expect(service.update(999, { roomId: 2 })).rejects.toThrow(NotFoundException);
    });

    it('rejects updating a schedule onto Sunday or outside 09:00–16:00 WIB', async () => {
      await expect(
        service.update(1, { tanggal: NEXT_SUNDAY, waktuMulai: '10:00', waktuSelesai: '11:00' }),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );

      await expect(
        service.update(1, { tanggal: NEXT_SUNDAY }),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );

      await expect(
        service.update(1, { waktuMulai: '08:30', waktuSelesai: '09:30' }),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );

      await expect(
        service.update(1, { waktuMulai: '15:30', waktuSelesai: '16:30' }),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );

      await expect(
        service.update(1, { waktuMulai: '08:30' }),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );

      await expect(
        service.update(1, { waktuSelesai: '16:30' }),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.outsideOperationalSchedule),
      );

      // Original schedule remains untouched
      expect(repo.schedules.get(1)?.tanggal).toBe(TOMORROW);
    });

    it('allows updating a schedule to boundary operational slots (Senin–Sabtu 09:00–10:00 and 15:00–16:00 WIB)', async () => {
      const moved = await service.update(1, {
        tanggal: SATURDAY,
        waktuMulai: '15:00',
        waktuSelesai: '16:00',
      });
      expect(moved).toMatchObject({
        id: 1,
        tanggal: SATURDAY,
        waktuMulai: '15:00',
        waktuSelesai: '16:00',
      });
    });
  });

  describe('updateStatus', () => {
    const admin = makeUser(Role.ADMIN);

    beforeEach(() => {
      repo.seed({
        id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TODAY, mulai: '08:00', selesai: '09:00', status: 'SCHEDULED',
      });
      repo.seed({
        id: 2, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: TOMORROW, mulai: '08:00', selesai: '09:00', status: 'SCHEDULED',
      });
      repo.seed({
        id: 3, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: YESTERDAY, mulai: '10:00', selesai: '11:00', status: 'COMPLETED',
      });
      repo.seed({
        id: 4, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: YESTERDAY, mulai: '11:00', selesai: '12:00', status: 'CANCELLED',
      });
      repo.seed({
        id: 5, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: YESTERDAY, mulai: '12:00', selesai: '13:00', status: 'NO_SHOW',
      });
    });

    it.each(['COMPLETED', 'CANCELLED', 'NO_SHOW'] as const)(
      'allows updating SCHEDULED to %s at any time and writes MANUAL audit log',
      async (nextStatus) => {
        const updated = await service.updateStatus(2, nextStatus, admin);
        expect(updated).toMatchObject({ id: 2, status: nextStatus });
        expect(repo.logs).toHaveLength(1);
        expect(repo.logs[0]).toMatchObject({
          scheduleId: 2,
          professionId: 2,
          userId: admin.id,
          aktivitas: 'STATUS_UPDATED',
        });
        expect(JSON.parse(repo.logs[0].dataSebelum)).toMatchObject({
          status: 'SCHEDULED',
          source: 'MANUAL',
          actorRole: Role.ADMIN,
        });
        expect(JSON.parse(repo.logs[0].dataSesudah)).toMatchObject({
          status: nextStatus,
          statusBefore: 'SCHEDULED',
          statusAfter: nextStatus,
          source: 'MANUAL',
          actorRole: Role.ADMIN,
        });
      },
    );

    it.each(['CANCELLED', 'NO_SHOW'] as const)(
      'allows ADMIN to correct COMPLETED status to %s and writes MANUAL audit log',
      async (correctionStatus) => {
        const updated = await service.updateStatus(3, correctionStatus, admin);
        expect(updated).toMatchObject({ id: 3, status: correctionStatus });
        expect(repo.logs).toHaveLength(1);
        expect(JSON.parse(repo.logs[0].dataSebelum).status).toBe('COMPLETED');
        expect(JSON.parse(repo.logs[0].dataSesudah)).toMatchObject({
          status: correctionStatus,
          statusBefore: 'COMPLETED',
          statusAfter: correctionStatus,
          source: 'MANUAL',
          actorRole: Role.ADMIN,
        });
      },
    );

    it('rejects reverting COMPLETED back to SCHEDULED with 400', async () => {
      await expect(service.updateStatus(3, 'SCHEDULED', admin)).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.statusTransitionForbidden),
      );
      expect(repo.logs).toHaveLength(0);
    });

    it('rejects non-ADMIN attempting to correct a COMPLETED schedule with 403', async () => {
      await expect(
        service.updateStatus(3, 'NO_SHOW', makeUser(Role.STAFF, 1)),
      ).rejects.toThrow(
        new ForbiddenException(SCHEDULE_MESSAGES.statusCorrectionAdminOnly),
      );
      expect(repo.logs).toHaveLength(0);
    });

    it('rejects updating to the same status or transitioning out of terminal statuses (CANCELLED / NO_SHOW)', async () => {
      await expect(service.updateStatus(1, 'SCHEDULED', admin)).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.statusUnchanged),
      );
      await expect(service.updateStatus(4, 'COMPLETED', admin)).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.statusTransitionForbidden),
      );
      await expect(service.updateStatus(5, 'COMPLETED', admin)).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.statusTransitionForbidden),
      );
      expect(repo.logs).toHaveLength(0);
    });

    it('returns 404 when schedule does not exist', async () => {
      await expect(service.updateStatus(999, 'COMPLETED', admin)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    beforeEach(() => {
      repo.seed({ id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1, tanggal: TODAY, mulai: '08:00', selesai: '09:00' });
      repo.seed({ id: 2, clientId: 1, professionId: 1, roomId: 1, serviceId: 1, tanggal: TOMORROW, mulai: '08:00', selesai: '09:00' });
    });

    it('deletes a future schedule', async () => {
      await service.remove(2);
      expect(repo.schedules.has(2)).toBe(false);
    });

    it('refuses to delete a hari-H schedule', async () => {
      await expect(service.remove(1)).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.sameDayDelete),
      );
      expect(repo.schedules.has(1)).toBe(true);
    });
  });

  describe('audit log (Admin changes)', () => {
    const admin = makeUser(Role.ADMIN);

    it('logs CREATED with an empty before-snapshot', async () => {
      const created = await service.create(createDto(), admin);
      expect(repo.logs).toHaveLength(1);
      expect(repo.logs[0]).toMatchObject({
        scheduleId: created.id,
        professionId: 1,
        userId: admin.id,
        aktivitas: 'CREATED',
        dataSebelum: '-',
      });
      expect(JSON.parse(repo.logs[0].dataSesudah)).toMatchObject({
        tanggal: TOMORROW,
        ruangan: 'Ruang 1',
      });
    });

    it('logs UPDATED with before and after snapshots', async () => {
      repo.seed({ id: 5, clientId: 1, professionId: 1, roomId: 1, serviceId: 1, tanggal: TOMORROW, mulai: '09:00', selesai: '10:00' });
      await service.update(5, { roomId: 2 }, admin);
      expect(repo.logs[0].aktivitas).toBe('UPDATED');
      expect(JSON.parse(repo.logs[0].dataSebelum).ruangan).toBe('Ruang 1');
      expect(JSON.parse(repo.logs[0].dataSesudah).ruangan).toBe('Ruang 2');
    });

    it('logs DELETED and keeps the before-snapshot', async () => {
      repo.seed({ id: 6, clientId: 1, professionId: 2, roomId: 1, serviceId: 1, tanggal: TOMORROW, mulai: '08:00', selesai: '09:00' });
      await service.remove(6, admin);
      expect(repo.logs[0]).toMatchObject({ scheduleId: 6, professionId: 2, aktivitas: 'DELETED', dataSesudah: '-' });
      expect(JSON.parse(repo.logs[0].dataSebelum).tanggal).toBe(TOMORROW);
    });

    it('does not log a rejected change', async () => {
      await expect(service.create(createDto({ tanggal: TODAY }), admin)).rejects.toThrow();
      expect(repo.logs).toHaveLength(0);
    });
  });

  describe('list / findOne visibility', () => {
    beforeEach(() => {
      repo.seed({ id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1, tanggal: TOMORROW, mulai: '08:00', selesai: '09:00' });
      repo.seed({ id: 2, clientId: 1, professionId: 2, roomId: 2, serviceId: 1, tanggal: TOMORROW, mulai: '08:00', selesai: '09:00' });
    });

    it('shows every schedule to ADMIN and OWNER', async () => {
      expect(await service.list(makeUser(Role.ADMIN), {})).toHaveLength(2);
      expect(await service.list(makeUser(Role.OWNER), {})).toHaveLength(2);
    });

    it('shows STAFF only the schedules of their own profession', async () => {
      const mine = await service.list(makeUser(Role.STAFF, 2), {});
      expect(mine.map((s) => s.id)).toEqual([2]);
      expect(await service.list(makeUser(Role.STAFF), {})).toEqual([]);
    });

    it('hides another profession’s schedule from STAFF on GET /:id', async () => {
      await expect(service.findOne(makeUser(Role.STAFF, 2), 2)).resolves.toMatchObject({ id: 2 });
      await expect(service.findOne(makeUser(Role.STAFF, 2), 1)).rejects.toThrow(NotFoundException);
    });

    it('filters active SCHEDULED sessions when status=SCHEDULED is requested', async () => {
      repo.seed({
        id: 3, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TODAY, mulai: '10:00', selesai: '11:00', status: 'COMPLETED',
      });
      repo.seed({
        id: 4, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: TODAY, mulai: '11:00', selesai: '12:00', status: 'CANCELLED',
      });

      const activeForAdmin = await service.list(makeUser(Role.ADMIN), { status: 'SCHEDULED' });
      expect(activeForAdmin.map((s) => s.id)).toEqual([1, 2]);

      const activeForStaff2 = await service.list(makeUser(Role.STAFF, 2), { status: 'SCHEDULED' });
      expect(activeForStaff2.map((s) => s.id)).toEqual([2]);
    });
  });

  describe('listHistory (past or terminal sessions, RBAC, filters & pagination)', () => {
    beforeEach(() => {
      // NOW = 2027-01-10 09:00 WIB
      // Past: ended before 09:00 WIB today (still SCHEDULED)
      repo.seed({
        id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TODAY, mulai: '07:30', selesai: '08:30', status: 'SCHEDULED',
      });
      // Past: yesterday, completed (staff 2)
      repo.seed({
        id: 2, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: YESTERDAY, mulai: '14:00', selesai: '15:00', status: 'COMPLETED',
      });
      // Past: two days ago, NO_SHOW (staff 1)
      repo.seed({
        id: 3, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: '2027-01-08', mulai: '10:00', selesai: '11:00', status: 'NO_SHOW',
      });
      // Boundary: ends exactly at NOW (09:00 WIB) and still SCHEDULED -> NOT strictly past & not terminal
      repo.seed({
        id: 4, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TODAY, mulai: '08:00', selesai: '09:00', status: 'SCHEDULED',
      });
      // Ongoing/Future today (09:30-10:30 WIB), still SCHEDULED
      repo.seed({
        id: 5, clientId: 1, professionId: 2, roomId: 2, serviceId: 1,
        tanggal: TODAY, mulai: '09:30', selesai: '10:30', status: 'SCHEDULED',
      });
      // Tomorrow, still SCHEDULED
      repo.seed({
        id: 6, clientId: 1, professionId: 1, roomId: 1, serviceId: 1,
        tanggal: TOMORROW, mulai: '09:00', selesai: '10:00', status: 'SCHEDULED',
      });
    });

    it('immediately includes a SCHEDULED session marked COMPLETED early (before waktuSelesai) in history for ADMIN, OWNER, and owning STAFF, and removes it from active SCHEDULED list', async () => {
      const admin = makeUser(Role.ADMIN);

      // Before manual completion, today's 09:30-10:30 session (#5) is NOT in history
      const beforeHistory = await service.listHistory(admin, {});
      expect(beforeHistory.items.map((i) => i.id)).not.toContain(5);

      // Admin manually marks session #5 COMPLETED before end time (10:30 WIB > NOW 09:00 WIB)
      const updated = await service.updateStatus(5, 'COMPLETED', admin);
      expect(updated.status).toBe('COMPLETED');

      // Immediately appears in history for ADMIN & OWNER as newest item with status COMPLETED
      for (const role of [Role.ADMIN, Role.OWNER] as const) {
        const result = await service.listHistory(makeUser(role), {});
        expect(result.items[0]).toMatchObject({
          id: 5,
          status: 'COMPLETED',
          sessionStatus: 'COMPLETED',
        });
        const completedOnly = await service.listHistory(makeUser(role), {
          status: 'COMPLETED',
        });
        expect(completedOnly.items.map((i) => i.id)).toEqual([5, 2]);
      }

      // Immediately appears in history for owning STAFF (professionId = 2)
      const staff2History = await service.listHistory(makeUser(Role.STAFF, 2), {});
      expect(staff2History.items.map((i) => i.id)).toEqual([5, 2]);

      // Hidden from another STAFF (professionId = 1)
      const staff1History = await service.listHistory(makeUser(Role.STAFF, 1), {});
      expect(staff1History.items.map((i) => i.id)).not.toContain(5);

      // No longer returned when querying active SCHEDULED sessions
      const activeForStaff2 = await service.list(makeUser(Role.STAFF, 2), {
        status: 'SCHEDULED',
      });
      expect(activeForStaff2.map((s) => s.id)).not.toContain(5);
    });

    it('also includes future CANCELLED and NO_SHOW sessions in history immediately', async () => {
      const admin = makeUser(Role.ADMIN);
      await service.updateStatus(6, 'CANCELLED', admin);
      await service.updateStatus(5, 'NO_SHOW', admin);

      const history = await service.listHistory(admin, {});
      expect(history.items.slice(0, 2).map((i) => ({ id: i.id, status: i.status }))).toEqual([
        { id: 6, status: 'CANCELLED' },
        { id: 5, status: 'NO_SHOW' },
      ]);
    });

    it('returns all past sessions with ScheduleStatus ordered newest first for ADMIN and OWNER', async () => {
      for (const role of [Role.ADMIN, Role.OWNER] as const) {
        const result = await service.listHistory(makeUser(role), {});
        expect(result.items.map((i) => ({ id: i.id, sessionStatus: i.sessionStatus }))).toEqual([
          { id: 1, sessionStatus: 'SCHEDULED' },
          { id: 2, sessionStatus: 'COMPLETED' },
          { id: 3, sessionStatus: 'NO_SHOW' },
        ]);
        expect(result.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
      }
    });

    it('lets ADMIN and OWNER filter by staffId, status, date range, and paginate', async () => {
      const byStaff = await service.listHistory(makeUser(Role.ADMIN), { staffId: 1 });
      expect(byStaff.items.map((i) => i.id)).toEqual([1, 3]);

      const completedOnly = await service.listHistory(makeUser(Role.OWNER), { status: 'COMPLETED' });
      expect(completedOnly.items.map((i) => i.id)).toEqual([2]);

      const scheduledOnly = await service.listHistory(makeUser(Role.OWNER), {
        status: 'SCHEDULED',
      });
      expect(scheduledOnly.items.map((i) => i.id)).toEqual([1]);

      const noShowOnly = await service.listHistory(makeUser(Role.OWNER), {
        status: 'NO_SHOW',
      });
      expect(noShowOnly.items.map((i) => i.id)).toEqual([3]);

      const ranged = await service.listHistory(makeUser(Role.ADMIN), {
        from: '2027-01-08',
        to: YESTERDAY,
      });
      expect(ranged.items.map((i) => i.id)).toEqual([2, 3]);

      const page2 = await service.listHistory(makeUser(Role.ADMIN), { page: 2, limit: 2 });
      expect(page2.items.map((i) => i.id)).toEqual([3]);
      expect(page2.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
    });

    it('locks STAFF to their own past sessions', async () => {
      const staff1 = await service.listHistory(makeUser(Role.STAFF, 1), {});
      expect(staff1.items.map((i) => i.id)).toEqual([1, 3]);
      expect(repo.listHistory).toHaveBeenCalledWith(
        expect.objectContaining({ professionId: 1 }),
      );

      // Passing own staffId is allowed
      const staff1Explicit = await service.listHistory(makeUser(Role.STAFF, 1), { staffId: 1 });
      expect(staff1Explicit.items.map((i) => i.id)).toEqual([1, 3]);

      // Staff without profession receives empty paginated result
      const noProf = await service.listHistory(makeUser(Role.STAFF), {});
      expect(noProf).toEqual({ items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } });
    });

    it('rejects STAFF requesting another staffId with 403 Forbidden', async () => {
      await expect(
        service.listHistory(makeUser(Role.STAFF, 1), { staffId: 2 }),
      ).rejects.toThrow(new ForbiddenException(SCHEDULE_MESSAGES.historyForbidden));

      await expect(
        service.listHistory(makeUser(Role.STAFF), { staffId: 2 }),
      ).rejects.toThrow(new ForbiddenException(SCHEDULE_MESSAGES.historyForbidden));
      expect(repo.listHistory).not.toHaveBeenCalled();
    });

    it('rejects invalid dates or inverted date range with 400', async () => {
      await expect(
        service.listHistory(makeUser(Role.ADMIN), { from: '2027-02-30' }),
      ).rejects.toThrow(new BadRequestException(SCHEDULE_MESSAGES.invalidDate));

      await expect(
        service.listHistory(makeUser(Role.ADMIN), { from: TODAY, to: YESTERDAY }),
      ).rejects.toThrow(new BadRequestException(SCHEDULE_MESSAGES.invalidDateRange));
    });

    it('blocks scheduling an inactive staff member while preserving their name in past session history', async () => {
      await expect(
        service.create(createDto({ professionId: 3 }), makeUser(Role.ADMIN)),
      ).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.professionInactive),
      );

      // Historical session belonging to inactive profession #3 still displays their name normally
      repo.seed({
        id: 99,
        clientId: 1,
        professionId: 3,
        roomId: 1,
        serviceId: 1,
        tanggal: YESTERDAY,
        mulai: '09:00',
        selesai: '10:00',
        status: 'COMPLETED',
      });

      const history = await service.listHistory(makeUser(Role.ADMIN), { staffId: 3 });
      expect(history.items).toHaveLength(1);
      expect(history.items[0].profession.nama).toBe('Nonaktif, M.Psi.');
    });
  });
});
