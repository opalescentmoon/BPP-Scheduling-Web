import { vi } from 'vitest';
import { ScheduleLogsService } from '../schedule-logs/schedule-logs.service.js';
import type {
  ScheduleLogRow,
  ScheduleLogsRepository,
} from '../schedule-logs/schedule-logs.repository.js';
import { Role, type User } from '../users/user.js';
import {
  AUTO_COMPLETE_LOG_REASON,
  computeAutoCompleteCutoff,
  formatJakartaTime,
  isPastGracePeriod,
  toJakartaInstant,
} from './schedule-rules.js';
import type {
  ScheduleLogWrite,
  ScheduleRow,
  ScheduleTx,
  SchedulesRepository,
} from './schedules.repository.js';
import { SchedulesService } from './schedules.service.js';
import type { ScheduleStatus, ScheduleView } from './schedules.types.js';
import { SessionAutoCompleteService } from './session-auto-complete.service.js';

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

class FakeRepo {
  schedules = new Map<number, ScheduleRow>();
  logs: ScheduleLogWrite[] = [];
  private locks = new Map<string, Mutex>();

  seed(row: {
    id: number;
    tanggal: string;
    mulai: string;
    selesai: string;
    status?: ScheduleStatus;
    professionId?: number;
  }) {
    this.schedules.set(row.id, {
      id: row.id,
      clientId: 1,
      professionId: row.professionId ?? 1,
      roomId: 1,
      serviceId: 1,
      tanggal: row.tanggal,
      waktuMulai: toJakartaInstant(row.tanggal, row.mulai),
      waktuSelesai: toJakartaInstant(row.tanggal, row.selesai),
      status: row.status ?? 'SCHEDULED',
    });
  }

  findAutoCompleteCandidateIds = vi.fn(async (cutoff: Date) =>
    [...this.schedules.values()]
      .filter((s) => s.status === 'SCHEDULED' && s.waktuSelesai <= cutoff)
      .sort((a, b) => a.waktuSelesai.getTime() - b.waktuSelesai.getTime() || a.id - b.id)
      .map((s) => s.id),
  );

  findView = vi.fn(async (id: number) => {
    const row = this.schedules.get(id);
    return row ? this.view(row) : null;
  });

  async transaction<T>(fn: (tx: ScheduleTx) => Promise<T>): Promise<T> {
    const held: (() => void)[] = [];
    const pending = new Map<number, ScheduleRow | null>();
    const pendingLogs: ScheduleLogWrite[] = [];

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
      lockProfession: async () => true,
      lockRoom: async () => true,
      serviceExists: async () => true,
      lockSchedule: async (id) => {
        await lock(`schedule:${id}`);
        await yieldTick();
        return visible().get(id) ?? null;
      },
      findConflicts: async () => [],
      findOrCreateClientId: async () => 1,
      insert: async () => 999,
      update: async () => {},
      updateStatus: async (id, status) => {
        await yieldTick();
        pending.set(id, { ...visible().get(id)!, status });
      },
      delete: async () => {},
      findView: async (id) => {
        const row = visible().get(id);
        return row ? this.view(row) : null;
      },
      insertLog: async (entry) => {
        pendingLogs.push(entry);
      },
    };

    try {
      const result = await fn(tx);
      for (const [id, row] of pending) {
        if (row) this.schedules.set(id, row);
        else this.schedules.delete(id);
      }
      this.logs.push(...pendingLogs);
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
      client: { id: 1, kodeKlien: '#1', nama: 'Andi' },
      profession: {
        id: s.professionId,
        userId: s.professionId + 10,
        nama: s.professionId === 1 ? 'Budi, M.Psi.' : 'Rina, S.Psi.',
        jenisProfesi: 'PSIKOLOG',
        bidangKeahlian: null,
      },
      room: { id: 1, namaRuangan: 'Ruang 1', status: true },
      service: { id: 1, namaLayanan: 'Konseling', deskripsi: '' },
    };
  }
}

const ADMIN: User = {
  id: 1,
  username: 'admin',
  nik: '3201012345678901',
  email: 'admin@bpp.test',
  nama: 'Admin Klinik',
  role: Role.ADMIN,
  isActive: true,
  profession: null,
};

const OWNER: User = {
  id: 2,
  username: 'owner',
  nik: '3201012345678902',
  email: 'owner@bpp.test',
  nama: 'Owner Klinik',
  role: Role.OWNER,
  isActive: true,
  profession: null,
};

const STAFF_ONE: User = {
  id: 11,
  username: 'budi',
  nik: '3201012345678903',
  email: 'budi@bpp.test',
  nama: 'Budi, M.Psi.',
  role: Role.STAFF,
  isActive: true,
  profession: { id: 1, jenisProfesi: 'PSIKOLOG', bidangKeahlian: null },
};

describe('SessionAutoCompleteService & WIB grace period', () => {
  it('computes WIB grace period accurately including across WIB midnight', () => {
    // 2027-01-10 23:00 WIB = 2027-01-10T16:00:00Z
    const endLateNightWib = toJakartaInstant('2027-01-10', '23:00');

    // 2027-01-11 00:59 WIB = 2027-01-10T17:59:00Z (1h 59m elapsed -> still within 2h grace)
    const beforeGrace = toJakartaInstant('2027-01-11', '00:59');
    expect(isPastGracePeriod(endLateNightWib, 2, beforeGrace)).toBe(false);

    // 2027-01-11 01:00 WIB = 2027-01-10T18:00:00Z (exactly 2h elapsed -> eligible)
    const atGrace = toJakartaInstant('2027-01-11', '01:00');
    expect(isPastGracePeriod(endLateNightWib, 2, atGrace)).toBe(true);
    expect(computeAutoCompleteCutoff(2, atGrace).toISOString()).toBe(
      endLateNightWib.toISOString(),
    );
  });

  it('auto-completes only SCHEDULED sessions past grace period and records SYSTEM audit logs', async () => {
    const repo = new FakeRepo();
    // Current WIB time: 2027-01-10 14:00 WIB (cutoff with 2h grace = 12:00 WIB)
    const now = toJakartaInstant('2027-01-10', '14:00');

    repo.seed({ id: 1, tanggal: '2027-01-10', mulai: '09:00', selesai: '10:00', status: 'SCHEDULED' }); // 4h ago -> auto-complete
    repo.seed({ id: 2, tanggal: '2027-01-10', mulai: '11:00', selesai: '12:00', status: 'SCHEDULED' }); // 2h ago -> auto-complete
    repo.seed({ id: 3, tanggal: '2027-01-10', mulai: '11:01', selesai: '12:01', status: 'SCHEDULED' }); // 1h59m ago -> keep SCHEDULED
    repo.seed({ id: 4, tanggal: '2027-01-10', mulai: '08:00', selesai: '09:00', status: 'CANCELLED' }); // manual CANCELLED -> never overwrite
    repo.seed({ id: 5, tanggal: '2027-01-10', mulai: '08:00', selesai: '09:00', status: 'NO_SHOW' }); // manual NO_SHOW -> never overwrite
    repo.seed({ id: 6, tanggal: '2027-01-10', mulai: '08:00', selesai: '09:00', status: 'COMPLETED' }); // already COMPLETED -> untouched

    const service = new SessionAutoCompleteService(
      repo as unknown as SchedulesRepository,
      undefined,
      { graceHours: 2, autoStart: false },
    );

    const count = await service.runSweep(now);
    expect(count).toBe(2);

    expect(repo.schedules.get(1)?.status).toBe('COMPLETED');
    expect(repo.schedules.get(2)?.status).toBe('COMPLETED');
    expect(repo.schedules.get(3)?.status).toBe('SCHEDULED');
    expect(repo.schedules.get(4)?.status).toBe('CANCELLED');
    expect(repo.schedules.get(5)?.status).toBe('NO_SHOW');
    expect(repo.schedules.get(6)?.status).toBe('COMPLETED');

    expect(repo.logs).toHaveLength(2);
    for (const log of repo.logs) {
      expect(log.aktivitas).toBe('STATUS_UPDATED');
      expect(log.actorType).toBe('SYSTEM');
      expect(log.userId).toBeNull();
      const before = JSON.parse(log.dataSebelum) as Record<string, unknown>;
      const after = JSON.parse(log.dataSesudah) as Record<string, unknown>;
      expect(before.status).toBe('SCHEDULED');
      expect(after.status).toBe('COMPLETED');
      expect(after.source).toBe('SYSTEM_AUTO_COMPLETE');
      expect(after.actorType).toBe('SYSTEM');
      expect(after.statusBefore).toBe('SCHEDULED');
      expect(after.statusAfter).toBe('COMPLETED');
      expect(after.reason).toBe(AUTO_COMPLETE_LOG_REASON);
    }
  });

  it('prevents duplicate execution and race conditions with concurrent sweeps and manual cancellation', async () => {
    const repo = new FakeRepo();
    const now = toJakartaInstant('2027-01-10', '15:00');
    repo.seed({ id: 10, tanggal: '2027-01-10', mulai: '09:00', selesai: '10:00', status: 'SCHEDULED' });

    const autoA = new SessionAutoCompleteService(
      repo as unknown as SchedulesRepository,
      undefined,
      { graceHours: 2, autoStart: false },
    );
    const autoB = new SessionAutoCompleteService(
      repo as unknown as SchedulesRepository,
      undefined,
      { graceHours: 2, autoStart: false },
    );

    // Two separate workers sweeping concurrently
    const [countA, countB] = await Promise.all([autoA.runSweep(now), autoB.runSweep(now)]);
    expect(countA + countB).toBe(1);
    expect(repo.schedules.get(10)?.status).toBe('COMPLETED');
    expect(repo.logs).toHaveLength(1);

    // Race between manual NO_SHOW and auto-complete on another schedule
    repo.seed({ id: 11, tanggal: '2027-01-10', mulai: '09:00', selesai: '10:00', status: 'SCHEDULED' });
    const schedulesService = new SchedulesService(
      repo as unknown as SchedulesRepository,
    );

    // Trigger manual NO_SHOW first, concurrent with auto-complete sweep
    await Promise.all([
      schedulesService.updateStatus(11, 'NO_SHOW', ADMIN),
      autoA.runSweep(now),
    ]);

    // Final status MUST be NO_SHOW (either manual won first and auto-complete skipped,
    // or auto-complete won first and Admin correction to NO_SHOW succeeded after).
    expect(repo.schedules.get(11)?.status).toBe('NO_SHOW');
  });

  it('allows Admin to manually correct an auto-completed session to CANCELLED or NO_SHOW and logs both actors', async () => {
    const repo = new FakeRepo();
    const now = toJakartaInstant('2027-01-10', '15:00');
    repo.seed({ id: 20, tanggal: '2027-01-10', mulai: '09:00', selesai: '10:00', status: 'SCHEDULED', professionId: 1 });
    repo.seed({ id: 21, tanggal: '2027-01-10', mulai: '09:00', selesai: '10:00', status: 'SCHEDULED', professionId: 2 });

    const autoService = new SessionAutoCompleteService(
      repo as unknown as SchedulesRepository,
      undefined,
      { graceHours: 2, autoStart: false },
    );
    const schedulesService = new SchedulesService(
      repo as unknown as SchedulesRepository,
      autoService,
    );

    // 1) System auto-completes both schedules
    expect(await autoService.runSweep(now)).toBe(2);
    expect(repo.schedules.get(20)?.status).toBe('COMPLETED');
    expect(repo.schedules.get(21)?.status).toBe('COMPLETED');

    // 2) Admin manually corrects #20 to NO_SHOW and #21 to CANCELLED
    const correctedNoShow = await schedulesService.updateStatus(20, 'NO_SHOW', ADMIN);
    const correctedCancelled = await schedulesService.updateStatus(21, 'CANCELLED', ADMIN);
    expect(correctedNoShow.status).toBe('NO_SHOW');
    expect(correctedCancelled.status).toBe('CANCELLED');

    expect(repo.logs).toHaveLength(4);

    // 3) Verify ScheduleLogsService exposes SYSTEM vs USER cleanly & enforces STAFF RBAC
    const fakeLogsRepo = {
      listAll: vi.fn(async (): Promise<ScheduleLogRow[]> =>
        repo.logs.map((entry, idx) => ({
          id: idx + 1,
          scheduleId: entry.scheduleId,
          professionId: entry.professionId,
          userId: entry.userId,
          actorType: entry.actorType ?? 'USER',
          aktivitas: entry.aktivitas,
          dataSebelum: entry.dataSebelum,
          dataSesudah: entry.dataSesudah,
          waktuPerubahan: new Date(now.getTime() + idx * 1000),
          changedBy:
            entry.userId === ADMIN.id
              ? { id: ADMIN.id, nama: ADMIN.nama, role: ADMIN.role }
              : null,
        })),
      ),
    };

    const logsService = new ScheduleLogsService(
      fakeLogsRepo as unknown as ScheduleLogsRepository,
    );

    const ownerLogs = await logsService.list(OWNER);
    expect(ownerLogs).toHaveLength(4);

    const systemLog = ownerLogs[0];
    expect(systemLog.actorType).toBe('SYSTEM');
    expect(systemLog.userId).toBeNull();
    expect(systemLog.changedBy).toBeNull();
    expect(systemLog.source).toBe('SYSTEM_AUTO_COMPLETE');
    expect(systemLog.reason).toBe(AUTO_COMPLETE_LOG_REASON);

    const manualCorrectionLog = ownerLogs[2];
    expect(manualCorrectionLog.actorType).toBe('USER');
    expect(manualCorrectionLog.userId).toBe(ADMIN.id);
    expect(manualCorrectionLog.changedBy).toEqual({
      id: ADMIN.id,
      nama: ADMIN.nama,
      role: Role.ADMIN,
    });
    expect(manualCorrectionLog.source).toBe('MANUAL');

    // STAFF_ONE (professionId=1) only sees logs for schedule #20 (1 system + 1 manual)
    const staffLogs = await logsService.list(STAFF_ONE);
    expect(staffLogs).toHaveLength(2);
    expect(staffLogs.every((l) => l.scheduleId === 20)).toBe(true);
  });

  it('registers and clears managed interval cleanly via Nest lifecycle hooks', async () => {
    vi.useFakeTimers();
    try {
      const repo = new FakeRepo();
      const service = new SessionAutoCompleteService(
        repo as unknown as SchedulesRepository,
        undefined,
        { graceHours: 2, intervalMinutes: 5, autoStart: true },
      );

      service.onModuleInit();
      await vi.advanceTimersByTimeAsync(0);
      expect(repo.findAutoCompleteCandidateIds).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
      expect(repo.findAutoCompleteCandidateIds).toHaveBeenCalledTimes(2);

      service.onModuleDestroy();
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(repo.findAutoCompleteCandidateIds).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('throttles syncIfStale on-read sweeps within the throttle window', async () => {
    const repo = new FakeRepo();
    const t0 = toJakartaInstant('2027-01-10', '14:00');
    const t1 = new Date(t0.getTime() + 10_000); // 10s later (< 30s throttle)
    const t2 = new Date(t0.getTime() + 31_000); // 31s later (> 30s throttle)

    const service = new SessionAutoCompleteService(
      repo as unknown as SchedulesRepository,
      undefined,
      { graceHours: 2, syncThrottleMs: 30_000, autoStart: false },
    );

    await service.syncIfStale(t0);
    await service.syncIfStale(t1);
    expect(repo.findAutoCompleteCandidateIds).toHaveBeenCalledTimes(1);

    await service.syncIfStale(t2);
    expect(repo.findAutoCompleteCandidateIds).toHaveBeenCalledTimes(2);
  });
});
