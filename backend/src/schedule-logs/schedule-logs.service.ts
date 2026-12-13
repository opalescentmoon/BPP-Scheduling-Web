import { Injectable, Optional } from '@nestjs/common';
import { AUTO_COMPLETE_LOG_REASON } from '../schedules/schedule-rules.js';
import {
  type LogActorType,
  SCHEDULE_STATUSES,
  type ScheduleStatus,
} from '../schedules/schedules.types.js';
import { SessionAutoCompleteService } from '../schedules/session-auto-complete.service.js';
import { Role, type User } from '../users/user.js';
import { ScheduleLogsRepository, type ScheduleLogRow } from './schedule-logs.repository.js';

/** Response shape; matches the frontend `ScheduleLog` type. */
export interface ScheduleLogView {
  id: number;
  scheduleId: number;
  userId: number | null;
  actorType: LogActorType;
  aktivitas: string;
  dataSebelum: string;
  dataSesudah: string;
  waktuPerubahan: string;
  client?: { id: number; kodeKlien: string; nama: string };
  profession?: {
    id: number;
    userId: number;
    nama: string;
    jenisProfesi: string;
    bidangKeahlian: string | null;
  };
  changedBy?: { id: number; nama: string; role: string } | null;
  scheduleStatus: ScheduleStatus;
  source?: string;
  reason?: string;
}

@Injectable()
export class ScheduleLogsService {
  constructor(
    private readonly repository: ScheduleLogsRepository,
    @Optional()
    private readonly autoCompleteService?: SessionAutoCompleteService,
  ) {}

  /** ADMIN and OWNER see every log; STAFF only logs about their own schedules. */
  async list(user: User): Promise<ScheduleLogView[]> {
    await this.autoCompleteService?.syncIfStale();
    const rows = await this.repository.listAll();
    if (user.role !== Role.STAFF) return rows.map(toView);

    const professionId = user.profession?.id;
    if (professionId === undefined) return [];
    return rows.filter((row) => involvesProfession(row, professionId)).map(toView);
  }
}

type Snapshot = Record<string, unknown>;

function parse(raw: string): Snapshot | null {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === 'object' ? (value as Snapshot) : null;
  } catch {
    return null;
  }
}

/** True when the schedule belonged to the staff before or after the change (covers reassignments). */
function involvesProfession(row: ScheduleLogRow, professionId: number): boolean {
  return (
    row.professionId === professionId ||
    parse(row.dataSebelum)?.professionId === professionId
  );
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function resolveLogStatus(
  aktivitas: string,
  subject: Snapshot | null,
): ScheduleStatus {
  if (aktivitas === 'DELETED') return 'CANCELLED';
  const rawStatus = subject?.status;
  if (
    typeof rawStatus === 'string' &&
    (SCHEDULE_STATUSES as readonly string[]).includes(rawStatus)
  ) {
    return rawStatus as ScheduleStatus;
  }
  if (rawStatus === true) return 'COMPLETED';
  return 'SCHEDULED';
}

function toView(row: ScheduleLogRow): ScheduleLogView {
  const after = parse(row.dataSesudah);
  const subject = after ?? parse(row.dataSebelum);
  const actorType: LogActorType =
    row.actorType === 'SYSTEM' ||
    after?.actorType === 'SYSTEM' ||
    after?.source === 'SYSTEM_AUTO_COMPLETE'
      ? 'SYSTEM'
      : 'USER';

  const view: ScheduleLogView = {
    id: row.id,
    scheduleId: row.scheduleId,
    userId: row.userId,
    actorType,
    aktivitas: row.aktivitas,
    dataSebelum: row.dataSebelum,
    dataSesudah: row.dataSesudah,
    waktuPerubahan: row.waktuPerubahan.toISOString(),
    scheduleStatus: resolveLogStatus(row.aktivitas, subject),
  };

  if (typeof after?.source === 'string' && after.source) {
    view.source = after.source;
  } else if (actorType === 'SYSTEM') {
    view.source = 'SYSTEM_AUTO_COMPLETE';
  }

  if (typeof after?.reason === 'string' && after.reason) {
    view.reason = after.reason;
  } else if (actorType === 'SYSTEM') {
    view.reason = AUTO_COMPLETE_LOG_REASON;
  }

  if (actorType === 'SYSTEM') {
    view.changedBy = null;
  } else if (row.changedBy) {
    view.changedBy = row.changedBy;
  }

  if (subject) {
    const clientId = Number(subject.clientId);
    if (Number.isFinite(clientId)) {
      view.client = {
        id: clientId,
        kodeKlien: `#${clientId}`,
        nama: str(subject.klien),
      };
    }
    const professionId = Number(subject.professionId);
    if (Number.isFinite(professionId)) {
      view.profession = {
        id: professionId,
        userId: Number(subject.professionUserId) || 0,
        nama: str(subject.psikologTerapis),
        jenisProfesi: str(subject.jenisProfesi),
        bidangKeahlian: typeof subject.bidangKeahlian === 'string' ? subject.bidangKeahlian : null,
      };
    }
  }
  return view;
}
