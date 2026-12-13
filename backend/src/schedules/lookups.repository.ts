import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';

@Injectable()
export class LookupsRepository {
  async rooms() {
    const rows = await db.orm.public.Rooms.orderBy((r) => r.id.asc()).all();
    return rows.map((r) => ({
      id: Number(r.id),
      namaRuangan: r.namaRuangan,
      status: r.status,
    }));
  }

  async services() {
    const rows = await db.orm.public.Services.orderBy((s) => s.id.asc()).all();
    return rows.map((s) => ({
      id: Number(s.id),
      namaLayanan: s.namaLayanan,
      deskripsi: s.deksripsi,
    }));
  }

  async professions(includeInactive = false) {
    const rows = await db.orm.public.Professions.where((p) =>
      p.jenisProfesi.in(['PSIKOLOG', 'TERAPIS']),
    )
      .include('profession_user')
      .orderBy((p) => p.nama.asc())
      .all();

    const filtered = includeInactive
      ? rows
      : rows.filter((p) => p.profession_user?.isActive === true);

    return filtered.map((p) => ({
      id: Number(p.id),
      userId: Number(p.userId),
      nama: p.nama,
      jenisProfesi: p.jenisProfesi,
      bidangKeahlian: p.bidangKeahlian ?? null,
      isActive: p.profession_user?.isActive ?? true,
    }));
  }

  async clients() {
    const rows = await db.orm.public.Clients.orderBy((c) => c.nama.asc()).all();
    return rows.map((c) => ({
      id: Number(c.id),
      kodeKlien: `#${c.id}`,
      nama: c.nama,
    }));
  }
}
