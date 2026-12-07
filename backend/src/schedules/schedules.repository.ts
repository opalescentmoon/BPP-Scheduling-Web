import { Injectable } from '@nestjs/common';
import { and, or } from '@prisma/orm-postgres/orm-client';
import { db } from '../../prisma/db.js';
import { formatJakartaTime } from './schedule-rules.js';
import type { ScheduleView } from './schedules.types.js';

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
  status: boolean;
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

export interface ConflictQuery {
  tanggal: string;
  waktuMulai: Date;
  waktuSelesai: Date;
  professionId: number;
  roomId: number;
  excludeId?: number;
}

export interface ListFilter {
  from?: string;
  to?: string;
  professionId?: number;
}

/** Data access used inside one transaction. Every call runs on the same `tx`. */
export interface ScheduleTx {
  /** Locks the profession row (FOR UPDATE) so bookings for it are serialized. */
  lockProfession(id: number): Promise<boolean>;
  /** Locks the room row (FOR UPDATE) so bookings for it are serialized. */
  lockRoom(id: number): Promise<boolean>;
  serviceExists(id: number): Promise<boolean>;
  lockSchedule(id: number): Promise<ScheduleRow | null>;
  findConflicts(query: ConflictQuery): Promise<ScheduleView[]>;
  findOrCreateClientId(nama: string): Promise<number>;
  insert(data: ScheduleWrite): Promise<number>;
  update(id: number, data: Partial<ScheduleWrite>): Promise<void>;
  updateStatus(id: number, status: boolean): Promise<void>;
  delete(id: number): Promise<void>;
  findView(id: number): Promise<ScheduleView | null>;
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
    const rows = await query
      .orderBy((s) => s.tanggal.asc())
      .orderBy((s) => s.waktuMulai.asc())
      .all();
    return rows.map(toView);
  }

  async findView(id: number): Promise<ScheduleView | null> {
    return findView(db, id);
  }
}

function scheduleTx(tx: Queryable): ScheduleTx {
  const orm = tx.orm.public;
  return {
    async lockProfession(id) {
      return Boolean(await orm.Professions.where({ id }).forUpdate().first());
    },
    async lockRoom(id) {
      return Boolean(await orm.Rooms.where({ id }).forUpdate().first());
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
        .filter((row) => row.id !== q.excludeId);
    },
    async findOrCreateClientId(nama) {
      // Idempotent under concurrency: Clients.nama is unique.
      const client = await orm.Clients.upsert({
        create: { nama },
        update: {},
        conflictOn: { nama },
      });
      return Number(client.id);
    },
    async insert(data) {
      const row = await orm.Schedules.create({ ...data, status: false });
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
