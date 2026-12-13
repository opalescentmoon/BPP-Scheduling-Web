import { Injectable } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import { db } from '../../prisma/db.js';
import { isForeignKeyViolation } from '../master-data/master-data.repository.js';
import {
  type Keahlian,
  type Profesi,
  Role,
  type UserProfession,
} from '../users/user.js';
import type { UniqueUserField } from '../users/users.repository.js';

export interface StaffSummaryView {
  id: number;
  username: string;
  email: string;
  nama: string;
  role: Role;
  isActive: boolean;
  anonymizedAt: string | null;
  profession: UserProfession | null;
  scheduleCount: number;
  upcomingScheduleCount: number;
  availabilityCount: number;
  logCount: number;
}

export interface StaffDetailView extends StaffSummaryView {
  nik: string | null;
}

/** @deprecated Use StaffDetailView or StaffSummaryView explicitly */
export type StaffView = StaffDetailView;

export interface CreateStaffRecordInput {
  username: string;
  nik: string;
  email: string;
  nama: string;
  passwordHash: string;
  jenisProfesi: Profesi;
  bidangKeahlian: Keahlian;
}

export interface UpdateStaffRecordInput {
  username?: string;
  nik?: string;
  email?: string;
  nama?: string;
  jenisProfesi?: Profesi;
  bidangKeahlian?: Keahlian;
  isActive?: boolean;
}

export interface AnonymizeStaffRecordInput {
  nama: string;
  username: string;
  email: string;
  passwordHash: string;
  anonymizedAt: Date;
}

export interface StaffAuditLogInput {
  actorUserId: number;
  aktivitas:
    | 'STAFF_UPDATE_ROUTINE'
    | 'STAFF_UPDATE_SENSITIVE'
    | 'STAFF_DEACTIVATE'
    | 'STAFF_REACTIVATE'
    | 'STAFF_ANONYMIZE';
  dataSebelum: string;
  dataSesudah: string;
}

export interface StaffRelationCounts {
  schedules: number;
  availabilities: number;
  logs: number;
}

interface UserRow {
  id: number;
  username: string;
  nik: string | null;
  email: string;
  nama: string;
  role: string;
  isActive: boolean;
  anonymizedAt: Date | string | null;
}

interface ProfessionRow {
  id: number;
  userId: number;
  nama: string;
  jenisProfesi: string;
  bidangKeahlian: string | null;
}

function countByKey(ids: number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const id of ids) {
    const normalized = Number(id);
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  return counts;
}

export { isForeignKeyViolation };

@Injectable()
export class StaffManagementRepository {
  async listStaff(): Promise<StaffView[]> {
    const now = new Date();
    const [users, professions, scheduleRefs, availabilityRefs, logRefs] =
      await Promise.all([
        db.orm.public.Users.where({ role: Role.STAFF })
          .orderBy((u) => u.nama.asc())
          .orderBy((u) => u.id.asc())
          .all(),
        db.orm.public.Professions.all(),
        db.orm.public.Schedules.select(
          'professionId',
          'waktuSelesai',
          'status',
        ).all(),
        db.orm.public.Availabilities.select('professionId').all(),
        db.orm.public.Logs.select('id', 'userId', 'professionId').all(),
      ]);

    const profByUserId = new Map<number, ProfessionRow>();
    const userIdByProfId = new Map<number, number>();
    for (const p of professions) {
      const uid = Number(p.userId);
      const pid = Number(p.id);
      profByUserId.set(uid, {
        id: pid,
        userId: uid,
        nama: p.nama,
        jenisProfesi: p.jenisProfesi,
        bidangKeahlian: p.bidangKeahlian ?? null,
      });
      userIdByProfId.set(pid, uid);
    }

    const scheduleCounts = new Map<number, number>();
    const upcomingCounts = new Map<number, number>();
    for (const s of scheduleRefs) {
      const pid = Number(s.professionId);
      scheduleCounts.set(pid, (scheduleCounts.get(pid) ?? 0) + 1);
      if (s.status === 'SCHEDULED' && new Date(s.waktuSelesai) > now) {
        upcomingCounts.set(pid, (upcomingCounts.get(pid) ?? 0) + 1);
      }
    }

    const availabilityCounts = countByKey(
      availabilityRefs.map((a) => Number(a.professionId)),
    );

    const logIdsByUserId = new Map<number, Set<number>>();
    const addLog = (uid: number, logId: number) => {
      let set = logIdsByUserId.get(uid);
      if (!set) {
        set = new Set<number>();
        logIdsByUserId.set(uid, set);
      }
      set.add(logId);
    };
    for (const l of logRefs) {
      const logId = Number(l.id);
      if (l.userId !== null) {
        addLog(Number(l.userId), logId);
      }
      if (l.professionId !== null) {
        const ownerUserId = userIdByProfId.get(Number(l.professionId));
        if (ownerUserId !== undefined) {
          addLog(ownerUserId, logId);
        }
      }
    }

    return users.map((u) => {
      const uid = Number(u.id);
      const prof = profByUserId.get(uid) ?? null;
      return toStaffView(
        u,
        prof,
        prof ? (scheduleCounts.get(prof.id) ?? 0) : 0,
        prof ? (upcomingCounts.get(prof.id) ?? 0) : 0,
        prof ? (availabilityCounts.get(prof.id) ?? 0) : 0,
        logIdsByUserId.get(uid)?.size ?? 0,
      );
    });
  }

  async findStaffById(id: number): Promise<StaffView | null> {
    const user = await db.orm.public.Users.where({ id }).first();
    if (!user || user.role !== Role.STAFF) {
      return null;
    }

    const prof = await db.orm.public.Professions.where({
      userId: Number(user.id),
    }).first();
    const profId = prof ? Number(prof.id) : null;
    const [counts, upcomingScheduleCount] = await Promise.all([
      this.countRelations(Number(user.id), profId),
      this.countUpcomingSchedules(profId),
    ]);

    return toStaffView(
      user,
      prof
        ? {
            id: Number(prof.id),
            userId: Number(prof.userId),
            nama: prof.nama,
            jenisProfesi: prof.jenisProfesi,
            bidangKeahlian: prof.bidangKeahlian ?? null,
          }
        : null,
      counts.schedules,
      upcomingScheduleCount,
      counts.availabilities,
      counts.logs,
    );
  }

  async findTakenField(
    fields: { username?: string; nik?: string; email?: string },
    excludeUserId?: number,
  ): Promise<UniqueUserField | null> {
    if (fields.username !== undefined) {
      const row = await db.orm.public.Users.where({
        username: fields.username.trim(),
      }).first();
      if (row && Number(row.id) !== excludeUserId) {
        return 'username';
      }
    }
    if (fields.nik !== undefined) {
      const row = await db.orm.public.Users.where({
        nik: fields.nik.trim(),
      }).first();
      if (row && Number(row.id) !== excludeUserId) {
        return 'nik';
      }
    }
    if (fields.email !== undefined) {
      const row = await db.orm.public.Users.where({
        email: fields.email.trim().toLowerCase(),
      }).first();
      if (row && Number(row.id) !== excludeUserId) {
        return 'email';
      }
    }
    return null;
  }

  async createStaff(input: CreateStaffRecordInput): Promise<StaffView> {
    const nama = input.nama.trim();
    return db.transaction(async (tx) => {
      const user = await tx.orm.public.Users.create({
        username: input.username.trim(),
        nik: input.nik.trim(),
        email: input.email.trim().toLowerCase(),
        nama,
        password: input.passwordHash,
        role: Role.STAFF,
      });
      const profession = await tx.orm.public.Professions.create({
        userId: user.id,
        nama,
        jenisProfesi: input.jenisProfesi,
        bidangKeahlian: input.bidangKeahlian,
      });
      return toStaffView(
        user,
        {
          id: Number(profession.id),
          userId: Number(profession.userId),
          nama: profession.nama,
          jenisProfesi: profession.jenisProfesi,
          bidangKeahlian: profession.bidangKeahlian ?? null,
        },
        0,
        0,
        0,
        0,
      );
    });
  }

  async updateStaff(
    id: number,
    input: UpdateStaffRecordInput,
    auditLog?: StaffAuditLogInput,
  ): Promise<StaffView | null> {
    const updated = await db.transaction(async (tx) => {
      const existing = await tx.orm.public.Users.where({ id }).first();
      if (!existing || existing.role !== Role.STAFF) {
        return null;
      }

      const userPatch: {
        username?: string;
        nik?: string;
        email?: string;
        nama?: string;
        isActive?: boolean;
      } = {};
      if (input.username !== undefined) userPatch.username = input.username.trim();
      if (input.nik !== undefined) userPatch.nik = input.nik.trim();
      if (input.email !== undefined) {
        userPatch.email = input.email.trim().toLowerCase();
      }
      if (input.nama !== undefined) userPatch.nama = input.nama.trim();
      if (input.isActive !== undefined) userPatch.isActive = input.isActive;

      const userRow =
        Object.keys(userPatch).length > 0
          ? await tx.orm.public.Users.where({ id }).update(userPatch)
          : existing;
      if (!userRow) {
        return null;
      }

      const existingProf = await tx.orm.public.Professions.where({
        userId: id,
      }).first();

      let profRow: ProfessionRow | null = existingProf
        ? {
            id: Number(existingProf.id),
            userId: Number(existingProf.userId),
            nama: existingProf.nama,
            jenisProfesi: existingProf.jenisProfesi,
            bidangKeahlian: existingProf.bidangKeahlian ?? null,
          }
        : null;

      if (existingProf) {
        const profPatch: {
          nama?: string;
          jenisProfesi?: Profesi;
          bidangKeahlian?: Keahlian;
        } = {};
        if (input.nama !== undefined) profPatch.nama = input.nama.trim();
        if (input.jenisProfesi !== undefined) {
          profPatch.jenisProfesi = input.jenisProfesi;
        }
        if (input.bidangKeahlian !== undefined) {
          profPatch.bidangKeahlian = input.bidangKeahlian;
        }
        if (Object.keys(profPatch).length > 0) {
          const nextProf = await tx.orm.public.Professions.where({
            userId: id,
          }).update(profPatch);
          if (nextProf) {
            profRow = {
              id: Number(nextProf.id),
              userId: Number(nextProf.userId),
              nama: nextProf.nama,
              jenisProfesi: nextProf.jenisProfesi,
              bidangKeahlian: nextProf.bidangKeahlian ?? null,
            };
          }
        }
      } else if (input.jenisProfesi && input.bidangKeahlian) {
        const createdProf = await tx.orm.public.Professions.create({
          userId: id,
          nama: userRow.nama,
          jenisProfesi: input.jenisProfesi,
          bidangKeahlian: input.bidangKeahlian,
        });
        profRow = {
          id: Number(createdProf.id),
          userId: Number(createdProf.userId),
          nama: createdProf.nama,
          jenisProfesi: createdProf.jenisProfesi,
          bidangKeahlian: createdProf.bidangKeahlian ?? null,
        };
      }

      if (auditLog) {
        await tx.orm.public.Logs.create({
          scheduleId: 0,
          professionId: null,
          userId: auditLog.actorUserId,
          aktivitas: auditLog.aktivitas,
          dataSebelum: auditLog.dataSebelum,
          dataSesudah: auditLog.dataSesudah,
        });
      }

      return { userRow, profRow };
    });

    if (!updated) {
      return null;
    }

    const profId = updated.profRow ? updated.profRow.id : null;
    const [counts, upcomingScheduleCount] = await Promise.all([
      this.countRelations(Number(updated.userRow.id), profId),
      this.countUpcomingSchedules(profId),
    ]);

    return toStaffView(
      updated.userRow,
      updated.profRow,
      counts.schedules,
      upcomingScheduleCount,
      counts.availabilities,
      counts.logs,
    );
  }

  async anonymizeStaff(
    id: number,
    input: AnonymizeStaffRecordInput,
    auditLog: StaffAuditLogInput,
  ): Promise<StaffView | null> {
    const result = await db.transaction(async (tx) => {
      const existing = await tx.orm.public.Users.where({ id }).first();
      if (!existing || existing.role !== Role.STAFF) {
        return null;
      }

      const userRow = await tx.orm.public.Users.where({ id }).update({
        nama: input.nama,
        username: input.username,
        email: input.email,
        nik: null,
        password: input.passwordHash,
        isActive: false,
        anonymizedAt: input.anonymizedAt,
      });
      if (!userRow) {
        return null;
      }

      const existingProf = await tx.orm.public.Professions.where({
        userId: id,
      }).first();
      let profRow: ProfessionRow | null = null;
      if (existingProf) {
        const nextProf = await tx.orm.public.Professions.where({
          userId: id,
        }).update({ nama: input.nama });
        if (nextProf) {
          profRow = {
            id: Number(nextProf.id),
            userId: Number(nextProf.userId),
            nama: nextProf.nama,
            jenisProfesi: nextProf.jenisProfesi,
            bidangKeahlian: nextProf.bidangKeahlian ?? null,
          };
        }
      }

      await tx.orm.public.Logs.create({
        scheduleId: 0,
        professionId: profRow?.id ?? null,
        userId: auditLog.actorUserId,
        aktivitas: auditLog.aktivitas,
        dataSebelum: auditLog.dataSebelum,
        dataSesudah: auditLog.dataSesudah,
      });

      return { userRow, profRow };
    });

    if (!result) {
      return null;
    }

    const profId = result.profRow ? result.profRow.id : null;
    const [counts, upcomingScheduleCount] = await Promise.all([
      this.countRelations(Number(result.userRow.id), profId),
      this.countUpcomingSchedules(profId),
    ]);

    return toStaffView(
      result.userRow,
      result.profRow,
      counts.schedules,
      upcomingScheduleCount,
      counts.availabilities,
      counts.logs,
    );
  }

  /**
   * Counts active upcoming schedules (`waktuSelesai > now && status === false`)
   * assigned to `professionId`. Used to guard against deactivating staff who still
   * have active or upcoming client sessions.
   */
  async countUpcomingSchedules(
    professionId: number | null,
    now: Date = new Date(),
  ): Promise<number> {
    if (professionId === null) {
      return 0;
    }
    const result = await db.orm.public.Schedules.where((s) =>
      and(
        s.professionId.eq(professionId),
        s.status.eq('SCHEDULED'),
        s.waktuSelesai.gt(now),
      ),
    ).aggregate((agg) => ({ total: agg.count() }));
    return result.total;
  }

  async countRelations(
    userId: number,
    professionId: number | null,
  ): Promise<StaffRelationCounts> {
    const [schedulesAgg, availabilitiesAgg, userLogs, profLogs] =
      await Promise.all([
        professionId !== null
          ? db.orm.public.Schedules.where({ professionId }).aggregate((agg) => ({
              total: agg.count(),
            }))
          : Promise.resolve({ total: 0 }),
        professionId !== null
          ? db.orm.public.Availabilities.where({ professionId }).aggregate(
              (agg) => ({ total: agg.count() }),
            )
          : Promise.resolve({ total: 0 }),
        db.orm.public.Logs.where({ userId }).select('id').all(),
        professionId !== null
          ? db.orm.public.Logs.where({ professionId }).select('id').all()
          : Promise.resolve([]),
      ]);

    const uniqueLogIds = new Set<number>();
    for (const l of userLogs) uniqueLogIds.add(Number(l.id));
    for (const l of profLogs) uniqueLogIds.add(Number(l.id));

    return {
      schedules: schedulesAgg.total,
      availabilities: availabilitiesAgg.total,
      logs: uniqueLogIds.size,
    };
  }

  async deleteStaff(id: number): Promise<void> {
    await db.orm.public.Users.where({ id }).delete();
  }
}

function toStaffView(
  user: UserRow,
  profession: ProfessionRow | null,
  scheduleCount: number,
  upcomingScheduleCount: number,
  availabilityCount: number,
  logCount: number,
): StaffView {
  return {
    id: Number(user.id),
    username: user.username,
    nik: user.nik ?? null,
    email: user.email,
    nama: user.nama,
    role: user.role as Role,
    isActive: user.isActive,
    anonymizedAt: user.anonymizedAt
      ? new Date(user.anonymizedAt).toISOString()
      : null,
    profession: profession
      ? {
          id: Number(profession.id),
          jenisProfesi: profession.jenisProfesi as Profesi,
          bidangKeahlian: (profession.bidangKeahlian as Keahlian | null) ?? null,
        }
      : null,
    scheduleCount,
    upcomingScheduleCount,
    availabilityCount,
    logCount,
  };
}
