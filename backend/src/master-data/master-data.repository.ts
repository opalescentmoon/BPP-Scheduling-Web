import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';

export interface RoomItem {
  id: number;
  namaRuangan: string;
  status: boolean;
  scheduleCount: number;
}

export interface ClientItem {
  id: number;
  kodeKlien: string;
  nama: string;
  scheduleCount: number;
}

export interface ServiceItem {
  id: number;
  namaLayanan: string;
  deskripsi: string;
  scheduleCount: number;
}

export function isForeignKeyViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    const candidate = current as { code?: unknown; sqlState?: unknown; cause?: unknown };
    if (
      candidate.sqlState === '23503' ||
      candidate.code === '23503' ||
      candidate.code === 'P2003'
    ) {
      return true;
    }
    current = candidate.cause;
  }
  return false;
}

function countByKey(ids: number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const id of ids) {
    const normalized = Number(id);
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  return counts;
}

@Injectable()
export class MasterDataRepository {
  // ── Rooms ───────────────────────────────────────────────────────────────

  async listRooms(): Promise<RoomItem[]> {
    const [rows, scheduleRefs] = await Promise.all([
      db.orm.public.Rooms.orderBy((r) => r.id.asc()).all(),
      db.orm.public.Schedules.select('roomId').all(),
    ]);
    const counts = countByKey(scheduleRefs.map((s) => Number(s.roomId)));
    return rows.map((r) => ({
      id: Number(r.id),
      namaRuangan: r.namaRuangan,
      status: r.status,
      scheduleCount: counts.get(Number(r.id)) ?? 0,
    }));
  }

  async findRoomById(id: number): Promise<RoomItem | null> {
    const row = await db.orm.public.Rooms.where({ id }).first();
    if (!row) return null;
    const scheduleCount = await this.countRoomSchedules(Number(row.id));
    return {
      id: Number(row.id),
      namaRuangan: row.namaRuangan,
      status: row.status,
      scheduleCount,
    };
  }

  async findRoomByNameInsensitive(
    namaRuangan: string,
    excludeId?: number,
  ): Promise<{ id: number; namaRuangan: string } | null> {
    const target = namaRuangan.trim().toLowerCase();
    const rows = await db.orm.public.Rooms.all();
    const match = rows.find(
      (r) =>
        r.namaRuangan.trim().toLowerCase() === target &&
        (excludeId === undefined || Number(r.id) !== excludeId),
    );
    return match ? { id: Number(match.id), namaRuangan: match.namaRuangan } : null;
  }

  async createRoom(data: { namaRuangan: string; status: boolean }): Promise<RoomItem> {
    const created = await db.orm.public.Rooms.create({
      namaRuangan: data.namaRuangan,
      status: data.status,
    });
    return {
      id: Number(created.id),
      namaRuangan: created.namaRuangan,
      status: created.status,
      scheduleCount: 0,
    };
  }

  async updateRoom(
    id: number,
    data: { namaRuangan?: string; status?: boolean },
  ): Promise<RoomItem | null> {
    const updated = await db.orm.public.Rooms.where({ id }).update(data);
    if (!updated) return null;
    const scheduleCount = await this.countRoomSchedules(id);
    return {
      id: Number(updated.id),
      namaRuangan: updated.namaRuangan,
      status: updated.status,
      scheduleCount,
    };
  }

  async countRoomSchedules(roomId: number): Promise<number> {
    const result = await db.orm.public.Schedules.where({ roomId }).aggregate(
      (agg) => ({ total: agg.count() }),
    );
    return result.total;
  }

  async deleteRoom(id: number): Promise<void> {
    await db.orm.public.Rooms.where({ id }).delete();
  }

  // ── Clients ─────────────────────────────────────────────────────────────

  async listClients(): Promise<ClientItem[]> {
    const [rows, scheduleRefs] = await Promise.all([
      db.orm.public.Clients.orderBy((c) => c.id.asc()).all(),
      db.orm.public.Schedules.select('clientId').all(),
    ]);
    const counts = countByKey(scheduleRefs.map((s) => Number(s.clientId)));
    return rows.map((c) => ({
      id: Number(c.id),
      kodeKlien: `#${c.id}`,
      nama: c.nama,
      scheduleCount: counts.get(Number(c.id)) ?? 0,
    }));
  }

  async findClientById(id: number): Promise<ClientItem | null> {
    const row = await db.orm.public.Clients.where({ id }).first();
    if (!row) return null;
    const scheduleCount = await this.countClientSchedules(Number(row.id));
    return {
      id: Number(row.id),
      kodeKlien: `#${row.id}`,
      nama: row.nama,
      scheduleCount,
    };
  }

  async createClient(data: { nama: string }): Promise<ClientItem> {
    const created = await db.orm.public.Clients.create({
      nama: data.nama,
    });
    return {
      id: Number(created.id),
      kodeKlien: `#${created.id}`,
      nama: created.nama,
      scheduleCount: 0,
    };
  }

  async updateClient(id: number, data: { nama: string }): Promise<ClientItem | null> {
    const updated = await db.orm.public.Clients.where({ id }).update({
      nama: data.nama,
    });
    if (!updated) return null;
    const scheduleCount = await this.countClientSchedules(id);
    return {
      id: Number(updated.id),
      kodeKlien: `#${updated.id}`,
      nama: updated.nama,
      scheduleCount,
    };
  }

  async countClientSchedules(clientId: number): Promise<number> {
    const result = await db.orm.public.Schedules.where({ clientId }).aggregate(
      (agg) => ({ total: agg.count() }),
    );
    return result.total;
  }

  async deleteClient(id: number): Promise<void> {
    await db.orm.public.Clients.where({ id }).delete();
  }

  // ── Services ────────────────────────────────────────────────────────────

  async listServices(): Promise<ServiceItem[]> {
    const [rows, scheduleRefs] = await Promise.all([
      db.orm.public.Services.orderBy((s) => s.id.asc()).all(),
      db.orm.public.Schedules.select('serviceId').all(),
    ]);
    const counts = countByKey(scheduleRefs.map((s) => Number(s.serviceId)));
    return rows.map((s) => ({
      id: Number(s.id),
      namaLayanan: s.namaLayanan,
      deskripsi: s.deksripsi,
      scheduleCount: counts.get(Number(s.id)) ?? 0,
    }));
  }

  async findServiceById(id: number): Promise<ServiceItem | null> {
    const row = await db.orm.public.Services.where({ id }).first();
    if (!row) return null;
    const scheduleCount = await this.countServiceSchedules(Number(row.id));
    return {
      id: Number(row.id),
      namaLayanan: row.namaLayanan,
      deskripsi: row.deksripsi,
      scheduleCount,
    };
  }

  async findServiceByNameInsensitive(
    namaLayanan: string,
    excludeId?: number,
  ): Promise<{ id: number; namaLayanan: string } | null> {
    const target = namaLayanan.trim().toLowerCase();
    const rows = await db.orm.public.Services.all();
    const match = rows.find(
      (s) =>
        s.namaLayanan.trim().toLowerCase() === target &&
        (excludeId === undefined || Number(s.id) !== excludeId),
    );
    return match ? { id: Number(match.id), namaLayanan: match.namaLayanan } : null;
  }

  async createService(data: {
    namaLayanan: string;
    deskripsi: string;
  }): Promise<ServiceItem> {
    const created = await db.orm.public.Services.create({
      namaLayanan: data.namaLayanan,
      deksripsi: data.deskripsi,
    });
    return {
      id: Number(created.id),
      namaLayanan: created.namaLayanan,
      deskripsi: created.deksripsi,
      scheduleCount: 0,
    };
  }

  async updateService(
    id: number,
    data: { namaLayanan?: string; deskripsi?: string },
  ): Promise<ServiceItem | null> {
    const payload: { namaLayanan?: string; deksripsi?: string } = {};
    if (data.namaLayanan !== undefined) payload.namaLayanan = data.namaLayanan;
    if (data.deskripsi !== undefined) payload.deksripsi = data.deskripsi;

    const updated = await db.orm.public.Services.where({ id }).update(payload);
    if (!updated) return null;
    const scheduleCount = await this.countServiceSchedules(id);
    return {
      id: Number(updated.id),
      namaLayanan: updated.namaLayanan,
      deskripsi: updated.deksripsi,
      scheduleCount,
    };
  }

  async countServiceSchedules(serviceId: number): Promise<number> {
    const result = await db.orm.public.Schedules.where({ serviceId }).aggregate(
      (agg) => ({ total: agg.count() }),
    );
    return result.total;
  }

  async deleteService(id: number): Promise<void> {
    await db.orm.public.Services.where({ id }).delete();
  }
}
