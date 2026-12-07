import {
  BadRequestException,
  ConflictException,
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
  ScheduleRow,
  ScheduleTx,
  SchedulesRepository,
} from './schedules.repository.js';
import { SCHEDULE_MESSAGES, SchedulesService } from './schedules.service.js';
import type { ScheduleView } from './schedules.types.js';

// "Now" for every test: 2027-01-10 09:00 WIB. Hari-H = 2027-01-10.
const NOW = new Date('2027-01-10T02:00:00Z');
const TODAY = '2027-01-10';
const TOMORROW = '2027-01-11';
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
  clients = new Map<number, string>([[1, 'Andi']]);
  professions = new Map<number, string>([
    [1, 'Budi, M.Psi.'],
    [2, 'Rina, S.Psi.'],
  ]);
  rooms = new Map<number, string>([
    [1, 'Ruang 1'],
    [2, 'Ruang 2'],
  ]);
  services = new Set([1]);
  private locks = new Map<string, Mutex>();
  private nextId = 100;

  seed(row: Omit<ScheduleRow, 'waktuMulai' | 'waktuSelesai' | 'status'> & {
    mulai: string;
    selesai: string;
    status?: boolean;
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
      status: row.status ?? false,
    });
  }

  list = vi.fn(async (filter: { professionId?: number }) =>
    [...this.schedules.values()]
      .filter((s) => filter.professionId === undefined || s.professionId === filter.professionId)
      .map((s) => this.view(s)),
  );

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
      lockRoom: async (id) => {
        if (!this.rooms.has(id)) return false;
        await lock(`room:${id}`);
        return true;
      },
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
        pending.set(id, { id, ...data, status: false });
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
    it('creates a schedule for tomorrow (WIB)', async () => {
      const created = await service.create(createDto());
      expect(created).toMatchObject({
        tanggal: TOMORROW,
        waktuMulai: '09:00',
        waktuSelesai: '10:00',
        status: false,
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
        .create(createDto({ professionId: 2, waktuMulai: '08:30', waktuSelesai: '09:15' }))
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
  });

  describe('updateStatus', () => {
    beforeEach(() => {
      repo.seed({ id: 1, clientId: 1, professionId: 1, roomId: 1, serviceId: 1, tanggal: TODAY, mulai: '08:00', selesai: '09:00' });
      repo.seed({ id: 2, clientId: 1, professionId: 1, roomId: 1, serviceId: 1, tanggal: TOMORROW, mulai: '08:00', selesai: '09:00' });
    });

    it('marks a hari-H session as done', async () => {
      await expect(service.updateStatus(1, true)).resolves.toMatchObject({ id: 1, status: true });
    });

    it('refuses to mark a future session as done', async () => {
      await expect(service.updateStatus(2, true)).rejects.toThrow(
        new BadRequestException(SCHEDULE_MESSAGES.statusTooEarly),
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
  });
});
