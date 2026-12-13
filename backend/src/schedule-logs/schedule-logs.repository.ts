import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';
import type { LogActorType } from '../schedules/schedules.types.js';

export interface ScheduleLogRow {
  id: number;
  scheduleId: number;
  professionId: number | null;
  userId: number | null;
  actorType: LogActorType;
  aktivitas: string;
  dataSebelum: string;
  dataSesudah: string;
  waktuPerubahan: Date;
  changedBy: { id: number; nama: string; role: string } | null;
}

@Injectable()
export class ScheduleLogsRepository {
  /** Newest first. Excludes non-schedule audit rows (scheduleId === 0). */
  async listAll(): Promise<ScheduleLogRow[]> {
    const rows = await db.orm.public.Logs.where((l) => l.scheduleId.gt(0))
      .include('log_user')
      .orderBy((l) => l.waktuPerubahan.desc())
      .orderBy((l) => l.id.desc())
      .all();
    return rows.map((row) => ({
      id: Number(row.id),
      scheduleId: Number(row.scheduleId),
      professionId: row.professionId === null ? null : Number(row.professionId),
      userId: row.userId === null ? null : Number(row.userId),
      actorType: row.actorType === 'SYSTEM' ? 'SYSTEM' : 'USER',
      aktivitas: row.aktivitas,
      dataSebelum: row.dataSebelum,
      dataSesudah: row.dataSesudah,
      waktuPerubahan: new Date(row.waktuPerubahan),
      changedBy: row.log_user
        ? {
            id: Number(row.log_user.id),
            nama: row.log_user.nama,
            role: row.log_user.role,
          }
        : null,
    }));
  }
}
