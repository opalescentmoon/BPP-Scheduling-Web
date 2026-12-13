import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AUTO_COMPLETE_LOG_REASON,
  buildScheduleLogSnapshot,
  computeAutoCompleteCutoff,
  DEFAULT_AUTO_COMPLETE_GRACE_HOURS,
  DEFAULT_AUTO_COMPLETE_INTERVAL_MINUTES,
} from './schedule-rules.js';
import { SchedulesRepository } from './schedules.repository.js';

const DEFAULT_SYNC_THROTTLE_MS = 30_000;
const MINUTE_MS = 60 * 1000;

export interface SessionAutoCompleteOptions {
  graceHours?: number;
  intervalMinutes?: number;
  syncThrottleMs?: number;
  autoStart?: boolean;
}

/**
 * Automatically marks overdue `SCHEDULED` sessions as `COMPLETED` once their
 * `waktuSelesai` has passed the configured WIB grace period (default: 2 hours),
 * recording an explicit `SYSTEM` audit log entry for every transitioned session.
 *
 * Uses a lightweight hybrid strategy:
 * - Managed `setInterval` sweep every 5 minutes (configurable via env).
 * - Throttled & in-flight deduplicated `syncIfStale()` called on schedule/log reads.
 * - Per-schedule Postgres `FOR UPDATE` row lock + status/cutoff re-check to prevent
 *   race conditions with concurrent sweeps or manual Admin `CANCELLED`/`NO_SHOW` updates.
 */
@Injectable()
export class SessionAutoCompleteService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SessionAutoCompleteService.name);
  private readonly graceHours: number;
  private readonly intervalMs: number;
  private readonly syncThrottleMs: number;
  private readonly autoStart: boolean;

  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight: Promise<number> | null = null;
  private lastSweepAt = 0;

  constructor(
    private readonly repository: SchedulesRepository,
    @Optional() configService?: ConfigService,
    @Optional() options?: SessionAutoCompleteOptions,
  ) {
    this.graceHours =
      options?.graceHours ??
      parseNonNegativeNumber(
        configService?.get<string>('SESSION_AUTO_COMPLETE_GRACE_HOURS') ??
          process.env['SESSION_AUTO_COMPLETE_GRACE_HOURS'],
        DEFAULT_AUTO_COMPLETE_GRACE_HOURS,
      );

    const intervalMinutes =
      options?.intervalMinutes ??
      parsePositiveNumber(
        configService?.get<string>('SESSION_AUTO_COMPLETE_INTERVAL_MINUTES') ??
          process.env['SESSION_AUTO_COMPLETE_INTERVAL_MINUTES'],
        DEFAULT_AUTO_COMPLETE_INTERVAL_MINUTES,
      );
    this.intervalMs = intervalMinutes * MINUTE_MS;

    this.syncThrottleMs = options?.syncThrottleMs ?? DEFAULT_SYNC_THROTTLE_MS;

    const nodeEnv =
      configService?.get<string>('NODE_ENV') ?? process.env['NODE_ENV'];
    const envEnabled =
      configService?.get<string>('SESSION_AUTO_COMPLETE_ENABLED') ??
      process.env['SESSION_AUTO_COMPLETE_ENABLED'];
    this.autoStart =
      options?.autoStart ?? (nodeEnv !== 'test' && envEnabled !== 'false');
  }

  getGraceHours(): number {
    return this.graceHours;
  }

  onModuleInit(): void {
    if (!this.autoStart) return;

    void this.runSweepSafe('startup');
    this.timer = setInterval(() => {
      void this.runSweepSafe('interval');
    }, this.intervalMs);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Throttled on-read synchronization.
   * Deduplicates concurrent calls and swallows transient failures so read endpoints remain available.
   */
  async syncIfStale(now: Date = new Date()): Promise<number> {
    if (this.inFlight) {
      return this.inFlight;
    }
    if (
      this.syncThrottleMs > 0 &&
      this.lastSweepAt > 0 &&
      now.getTime() - this.lastSweepAt < this.syncThrottleMs
    ) {
      return 0;
    }
    return this.runSweepSafe('on-read', now);
  }

  /**
   * Executes one full auto-complete sweep. Concurrent callers share the in-flight run.
   * Returns the count of schedules transitioned from `SCHEDULED` to `COMPLETED`.
   */
  async runSweep(now: Date = new Date()): Promise<number> {
    if (this.inFlight) {
      return this.inFlight;
    }

    const run = this.executeSweep(now).finally(() => {
      this.lastSweepAt = now.getTime();
      this.inFlight = null;
    });
    this.inFlight = run;
    return run;
  }

  private async runSweepSafe(
    trigger: 'startup' | 'interval' | 'on-read',
    now: Date = new Date(),
  ): Promise<number> {
    try {
      const completedCount = await this.runSweep(now);
      if (completedCount > 0) {
        this.logger.log(
          `Auto-completed ${completedCount} overdue session(s) (${trigger}, grace=${this.graceHours}h WIB).`,
        );
      }
      return completedCount;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Session auto-complete sweep failed (${trigger}): ${message}`,
      );
      return 0;
    }
  }

  private async executeSweep(now: Date): Promise<number> {
    const cutoff = computeAutoCompleteCutoff(this.graceHours, now);
    const candidateIds = await this.repository.findAutoCompleteCandidateIds(cutoff);
    if (candidateIds.length === 0) return 0;

    let completedCount = 0;
    for (const id of candidateIds) {
      const transitioned = await this.completeOneIfEligible(id, cutoff);
      if (transitioned) completedCount += 1;
    }
    return completedCount;
  }

  /**
   * Atomically locks the schedule row, verifies it is still `SCHEDULED` and past the
   * grace cutoff, marks it `COMPLETED`, and writes a `SYSTEM` audit log in one transaction.
   */
  private async completeOneIfEligible(
    id: number,
    cutoff: Date,
  ): Promise<boolean> {
    return this.repository.transaction(async (tx) => {
      const existing = await tx.lockSchedule(id);
      if (!existing) return false;

      if (
        existing.status !== 'SCHEDULED' ||
        existing.waktuSelesai.getTime() > cutoff.getTime()
      ) {
        return false;
      }

      const before = await tx.findView(id);
      if (!before) return false;

      await tx.updateStatus(id, 'COMPLETED');
      const updated = await tx.findView(id);
      if (!updated) return false;

      const meta = {
        source: 'SYSTEM_AUTO_COMPLETE' as const,
        actorType: 'SYSTEM' as const,
        statusBefore: 'SCHEDULED' as const,
        statusAfter: 'COMPLETED' as const,
        reason: AUTO_COMPLETE_LOG_REASON,
      };

      await tx.insertLog({
        scheduleId: updated.id,
        professionId: updated.professionId,
        userId: null,
        actorType: 'SYSTEM',
        aktivitas: 'STATUS_UPDATED',
        dataSebelum: buildScheduleLogSnapshot(before, meta),
        dataSesudah: buildScheduleLogSnapshot(updated, meta),
      });

      return true;
    });
  }
}

function parseNonNegativeNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
