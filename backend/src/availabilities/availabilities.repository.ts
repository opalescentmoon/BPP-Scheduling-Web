import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';
import { formatJakartaTime } from '../schedules/schedule-rules.js';

type Queryable = Pick<typeof db, 'orm'>;

/** One stored availability. `tanggalSelesai` falls back to `tanggal`; times are `HH:mm` WIB. */
export interface AvailabilityView {
  id: number;
  professionId: number;
  /** Alias of `tanggalMulai`, kept for the existing `Availability` frontend type. */
  tanggal: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  waktuMulai: string;
  waktuSelesai: string;
  status: boolean;
  keterangan: string;
  profession?: {
    id: number;
    userId: number;
    nama: string;
    jenisProfesi: string;
    bidangKeahlian: string | null;
  };
}

export interface AvailabilityWrite {
  tanggal: string;
  tanggalSelesai: string;
  waktuMulai: Date;
  waktuSelesai: Date;
  status: boolean;
  keterangan: string;
}

export interface AvailabilityTx {
  /** Locks the profession row so concurrent writes for one staff are serialized. */
  lockProfession(id: number): Promise<boolean>;
  findById(id: number): Promise<AvailabilityView | null>;
  listByProfession(professionId: number): Promise<AvailabilityView[]>;
  insert(professionId: number, data: AvailabilityWrite): Promise<number>;
  update(id: number, data: Partial<AvailabilityWrite>): Promise<void>;
  delete(id: number): Promise<void>;
}

@Injectable()
export class AvailabilitiesRepository {
  transaction<T>(fn: (tx: AvailabilityTx) => Promise<T>): Promise<T> {
    return db.transaction((tx) => fn(availabilityTx(tx)));
  }

  async listByProfession(professionId: number): Promise<AvailabilityView[]> {
    return listByProfession(db, professionId);
  }

  async findById(id: number): Promise<AvailabilityView | null> {
    return findById(db, id);
  }

  /** Active staff's availabilities, with the staff profile attached (excludes inactive accounts). */
  async listAll(): Promise<AvailabilityView[]> {
    const [rows, activeUsers] = await Promise.all([
      db.orm.public.Availabilities.include('avail_profession')
        .orderBy((a) => a.tanggal.asc())
        .orderBy((a) => a.waktuMulai.asc())
        .all(),
      db.orm.public.Users.where({ isActive: true }).select('id').all(),
    ]);
    const activeUserIds = new Set(activeUsers.map((u) => Number(u.id)));
    return rows
      .filter((row) =>
        row.avail_profession
          ? activeUserIds.has(Number(row.avail_profession.userId))
          : false,
      )
      .map((row) => toView(row, row.avail_profession));
  }
}

function availabilityTx(tx: Queryable): AvailabilityTx {
  const orm = tx.orm.public;
  return {
    async lockProfession(id) {
      return Boolean(await orm.Professions.where({ id }).forUpdate().first());
    },
    findById: (id) => findById(tx, id),
    listByProfession: (professionId) => listByProfession(tx, professionId),
    async insert(professionId, data) {
      const row = await orm.Availabilities.create({ professionId, ...data });
      return Number(row.id);
    },
    async update(id, data) {
      await orm.Availabilities.where({ id }).update(data);
    },
    async delete(id) {
      await orm.Availabilities.where({ id }).delete();
    },
  };
}

async function findById(q: Queryable, id: number): Promise<AvailabilityView | null> {
  const row = await q.orm.public.Availabilities.where({ id }).first();
  return row ? toView(row) : null;
}

async function listByProfession(
  q: Queryable,
  professionId: number,
): Promise<AvailabilityView[]> {
  const rows = await q.orm.public.Availabilities.where({ professionId })
    .orderBy((a) => a.tanggal.asc())
    .orderBy((a) => a.waktuMulai.asc())
    .all();
  return rows.map((row) => toView(row));
}

interface AvailabilityRow {
  id: number;
  professionId: number;
  tanggal: string;
  tanggalSelesai: string | null;
  waktuMulai: Date;
  waktuSelesai: Date;
  status: boolean;
  keterangan: string;
}

interface ProfessionRow {
  id: number;
  userId: number;
  nama: string;
  jenisProfesi: string;
  bidangKeahlian: string | null;
}

function toView(row: AvailabilityRow, profession?: ProfessionRow): AvailabilityView {
  const tanggalSelesai = row.tanggalSelesai ?? row.tanggal;
  return {
    id: Number(row.id),
    professionId: Number(row.professionId),
    tanggal: row.tanggal,
    tanggalMulai: row.tanggal,
    tanggalSelesai,
    waktuMulai: formatJakartaTime(row.waktuMulai),
    waktuSelesai: formatJakartaTime(row.waktuSelesai),
    status: row.status,
    keterangan: row.keterangan ?? '',
    ...(profession && {
      profession: {
        id: Number(profession.id),
        userId: Number(profession.userId),
        nama: profession.nama,
        jenisProfesi: profession.jenisProfesi,
        bidangKeahlian: profession.bidangKeahlian ?? null,
      },
    }),
  };
}
