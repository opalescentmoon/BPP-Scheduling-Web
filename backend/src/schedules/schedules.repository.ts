import { Injectable } from '@nestjs/common';
import { and, or } from '@prisma/orm-postgres/orm-client';
import { db } from '../../prisma/db.js';
import { formatJakartaTime, type AvailabilityWindow } from './schedule-rules.js';
import type {
  LogActorType,
  ScheduleStatus,
  ScheduleView,
} from './schedules.types.js';

type Queryable = Pick<typeof db, 'orm'>;

export interface ScheduleRow {
  id: number;
  clientId: number;
  professionId: number;
  roomId: number;
  serviceId: number;
  tanggal: string;
  waktuMulai: Date;
  waktuSelesai: Date;
  status: ScheduleStatus;
}

export interface ScheduleWrite {
  clientId: number;
  professionId: number;
  roomId: number;
  serviceId: number;
  tanggal: string;
  waktuMulai: Date;
  waktuSelesai: Date;
}

export interface ScheduleLogWrite {
  scheduleId: number;
  professionId: number;
  userId: number | null;
  actorType?: LogActorType;
  aktivitas: 'CREATED' | 'UPDATED' | 'DELETED' | 'STATUS_UPDATED';
  dataSebelum: string;
  dataSesudah: string;
}

export interface ConflictQuery {
  tanggal: string;
  waktuMulai: Date;
  waktuSelesai: Date;
  professionId: number;
  roomId: number;
  excludeId?: number;
}

const TERMINAL_HISTORY_STATUSES: ScheduleStatus[] = [
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
];

export interface ListFilter {
  from?: string;
  to?: string;
  professionId?: number;
  status?: ScheduleStatus;
}

export interface HistoryFilter {
  before: Date;
  professionId?: number;
  from?: string;
  to?: string;
  status?: ScheduleStatus;
  page: number;
  limit: number;
}

/** Data access used inside one transaction. Every call runs on the same `tx`. */
export interface ScheduleTx {
  /** Locks the profession row (FOR UPDATE) so bookings for it are serialized. */
  lockProfession(id: number): Promise<boolean>;
  /** True when the profession belongs to an active (`isActive = true`) user account. */
  isProfessionActive?(id: number): Promise<boolean>;
  /** Locks the room row (FOR UPDATE) so bookings for it are serialized. */
  lockRoom(id: number): Promise<boolean>;
  /** True when the room is active (`status = true`); inactive rooms cannot be booked. */
  isRoomActive?(id: number): Promise<boolean>;
  /** The profession's availability entries, used to validate a booking's time. */
  listAvailabilityWindows?(professionId: number): Promise<AvailabilityWindow[]>;
  serviceExists(id: number): Promise<boolean>;
  lockSchedule(id: number): Promise<ScheduleRow | null>;
  findConflicts(query: ConflictQuery): Promise<ScheduleView[]>;
  findOrCreateClientId(nama: string): Promise<number>;
  insert(data: ScheduleWrite): Promise<number>;
  update(id: number, data: Partial<ScheduleWrite>): Promise<void>;
  updateStatus(id: number, status: ScheduleStatus): Promise<void>;
  delete(id: number): Promise<void>;
  findView(id: number): Promise<ScheduleView | null>;
  /** Audit trail row; written in the same transaction as the change it describes. */
  insertLog(entry: ScheduleLogWrite): Promise<void>;
}

@Injectable()
export class SchedulesRepository {
  transaction<T>(fn: (tx: ScheduleTx) => Promise<T>): Promise<T> {
    return db.transaction((tx) => fn(scheduleTx(tx)));
  }

  async list(filter: ListFilter): Promise<ScheduleView[]> {
    let query = withRelations(db.orm.public.Schedules);
    if (filter.from !== undefined) {
      const from = filter.from;
      query = query.where((s) => s.tanggal.gte(from));
    }
    if (filter.to !== undefined) {
      const to = filter.to;
      query = query.where((s) => s.tanggal.lte(to));
    }
    if (filter.professionId !== undefined) {
      const professionId = filter.professionId;
      query = query.where((s) => s.professionId.eq(professionId));
    }
    if (filter.status !== undefined) {
      const status = filter.status;
      query = query.where((s) => s.status.eq(status));
    }
    const rows = await query
      .orderBy((s) => s.tanggal.asc())
      .orderBy((s) => s.waktuMulai.asc())
      .all();
    return rows.map(toView);
  }

  async listHistory(
    filter: HistoryFilter,
  ): Promise<{ items: ScheduleView[]; total: number }> {
    let countQuery = db.orm.public.Schedules.where((s) =>
      or(
        s.waktuSelesai.lt(filter.before),
        s.status.in(TERMINAL_HISTORY_STATUSES),
      ),
    );
    let rowsQuery = withRelations(db.orm.public.Schedules).where((s) =>
      or(
        s.waktuSelesai.lt(filter.before),
        s.status.in(TERMINAL_HISTORY_STATUSES),
      ),
    );

    if (filter.professionId !== undefined) {
      const professionId = filter.professionId;
      countQuery = countQuery.where((s) => s.professionId.eq(professionId));
      rowsQuery = rowsQuery.where((s) => s.professionId.eq(professionId));
    }
    if (filter.from !== undefined) {
      const from = filter.from;
      countQuery = countQuery.where((s) => s.tanggal.gte(from));
      rowsQuery = rowsQuery.where((s) => s.tanggal.gte(from));
    }
    if (filter.to !== undefined) {
      const to = filter.to;
      countQuery = countQuery.where((s) => s.tanggal.lte(to));
      rowsQuery = rowsQuery.where((s) => s.tanggal.lte(to));
    }
    if (filter.status !== undefined) {
      const status = filter.status;
      countQuery = countQuery.where((s) => s.status.eq(status));
      rowsQuery = rowsQuery.where((s) => s.status.eq(status));
    }

    const offset = (filter.page - 1) * filter.limit;
    const [totals, rows] = await Promise.all([
      countQuery.aggregate((agg) => ({ total: agg.count() })),
      rowsQuery
        .orderBy([
          (s) => s.tanggal.desc(),
          (s) => s.waktuSelesai.desc(),
          (s) => s.id.desc(),
        ])
        .limit(filter.limit)
        .offset(offset)
        .all(),
    ]);

    return {
      items: rows.map(toView),
      total: totals.total,
    };
  }

  async findView(id: number): Promise<ScheduleView | null> {
    return findView(db, id);
  }

  /** Finds IDs of SCHEDULED sessions whose `waktuSelesai` has passed the cutoff. */
  async findAutoCompleteCandidateIds(cutoff: Date): Promise<number[]> {
    const rows = await db.orm.public.Schedules.where((s) =>
      and(s.status.eq('SCHEDULED'), s.waktuSelesai.lte(cutoff)),
    )
      .select('id')
      .orderBy((s) => s.waktuSelesai.asc())
      .orderBy((s) => s.id.asc())
      .all();
    return rows.map((row) => Number(row.id));
  }
}

function scheduleTx(tx: Queryable): ScheduleTx {
  const orm = tx.orm.public;
  return {
    async lockProfession(id) {
      return Boolean(await orm.Professions.where({ id }).forUpdate().first());
    },
    async isProfessionActive(id) {
      const row = await orm.Professions.where({ id })
        .include('profession_user')
        .first();
      return Boolean(row?.profession_user?.isActive);
    },
    async lockRoom(id) {
      return Boolean(await orm.Rooms.where({ id }).forUpdate().first());
    },
    async isRoomActive(id) {
      const row = await orm.Rooms.where({ id }).first();
      return Boolean(row?.status);
    },
    async listAvailabilityWindows(professionId) {
      const rows = await orm.Availabilities.where({ professionId }).all();
      return rows.map((row) => ({
        tanggalMulai: row.tanggal,
        tanggalSelesai: row.tanggalSelesai ?? row.tanggal,
        waktuMulai: formatJakartaTime(row.waktuMulai),
        waktuSelesai: formatJakartaTime(row.waktuSelesai),
        status: row.status,
      }));
    },
    async serviceExists(id) {
      return Boolean(await orm.Services.where({ id }).first());
    },
    async lockSchedule(id) {
      const row = await orm.Schedules.where({ id }).forUpdate().first();
      return row ? toRow(row) : null;
    },
    async findConflicts(q) {
      const rows = await withRelations(orm.Schedules)
        .where((s) =>
          and(
            s.tanggal.eq(q.tanggal),
            s.waktuMulai.lt(q.waktuSelesai),
            s.waktuSelesai.gt(q.waktuMulai),
            or(s.professionId.eq(q.professionId), s.roomId.eq(q.roomId)),
          ),
        )
        .orderBy((s) => s.waktuMulai.asc())
        .all();
      return rows
        .map(toView)
        .filter(
          (row) =>
            row.id !== q.excludeId &&
            row.status !== 'CANCELLED' &&
            row.status !== 'NO_SHOW',
        );
    },
    async findOrCreateClientId(nama) {
      const existing = await orm.Clients.where({ nama })
        .orderBy((c) => c.id.asc())
        .first();
      if (existing) {
        return Number(existing.id);
      }
      const created = await orm.Clients.create({ nama });
      return Number(created.id);
    },
    async insert(data) {
      const row = await orm.Schedules.create({ ...data, status: 'SCHEDULED' });
      return Number(row.id);
    },
    async update(id, data) {
      await orm.Schedules.where({ id }).update(data);
    },
    async updateStatus(id, status) {
      await orm.Schedules.where({ id }).update({ status });
    },
    async delete(id) {
      await orm.Schedules.where({ id }).delete();
    },
    findView: (id) => findView(tx, id),
    async insertLog(entry) {
      await orm.Logs.create({
        ...entry,
        actorType: entry.actorType ?? 'USER',
      });
    },
  };
}

function withRelations(collection: typeof db.orm.public.Schedules) {
  return collection
    .include('sched_client')
    .include('sched_profession')
    .include('sched_room')
    .include('sched_service');
}

async function findView(q: Queryable, id: number): Promise<ScheduleView | null> {
  const row = await withRelations(q.orm.public.Schedules).where({ id }).first();
  return row ? toView(row) : null;
}

function toRow(row: ScheduleRow): ScheduleRow {
  return {
    id: Number(row.id),
    clientId: Number(row.clientId),
    professionId: Number(row.professionId),
    roomId: Number(row.roomId),
    serviceId: Number(row.serviceId),
    tanggal: row.tanggal,
    waktuMulai: row.waktuMulai,
    waktuSelesai: row.waktuSelesai,
    status: row.status,
  };
}

interface ScheduleWithRelationsRow extends ScheduleRow {
  sched_client: { id: number; nama: string };
  sched_profession: {
    id: number;
    userId: number;
    nama: string;
    jenisProfesi: string;
    bidangKeahlian: string | null;
  };
  sched_room: { id: number; namaRuangan: string; status: boolean };
  sched_service: { id: number; namaLayanan: string; deksripsi: string };
}

function toView(row: ScheduleWithRelationsRow): ScheduleView {
  const base = toRow(row);
  return {
    ...base,
    waktuMulai: formatJakartaTime(base.waktuMulai),
    waktuSelesai: formatJakartaTime(base.waktuSelesai),
    client: {
      id: Number(row.sched_client.id),
      kodeKlien: `#${row.sched_client.id}`,
      nama: row.sched_client.nama,
    },
    profession: {
      id: Number(row.sched_profession.id),
      userId: Number(row.sched_profession.userId),
      nama: row.sched_profession.nama,
      jenisProfesi: row.sched_profession.jenisProfesi,
      bidangKeahlian: row.sched_profession.bidangKeahlian,
    },
    room: {
      id: Number(row.sched_room.id),
      namaRuangan: row.sched_room.namaRuangan,
      status: row.sched_room.status,
    },
    service: {
      id: Number(row.sched_service.id),
      namaLayanan: row.sched_service.namaLayanan,
      deskripsi: row.sched_service.deksripsi,
    },
  };
}
