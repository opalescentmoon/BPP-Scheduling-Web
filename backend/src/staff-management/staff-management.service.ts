import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { AuthService } from '../auth/auth.service.js';
import {
  type Keahlian,
  KEAHLIAN_BY_PROFESI,
  REGISTRABLE_PROFESI,
  type User,
} from '../users/user.js';
import {
  extractUniqueUserField,
  isUniqueConstraintError,
  type UniqueUserField,
} from '../users/users.repository.js';
import type {
  CreateStaffDto,
  ListStaffQueryDto,
  UpdateStaffDto,
} from './staff-management.dto.js';
import {
  isForeignKeyViolation,
  type StaffAuditLogInput,
  StaffManagementRepository,
  type StaffDetailView,
  type StaffSummaryView,
} from './staff-management.repository.js';

const BCRYPT_ROUNDS = 12;

const UNIQUE_CONFLICT_MESSAGES: Record<UniqueUserField, string> = {
  username: 'Username sudah digunakan',
  nik: 'NIK sudah terdaftar',
  email: 'Email sudah terdaftar',
};

export const STAFF_ERROR_CODES = {
  hasHistory: 'STAFF_HAS_HISTORY',
  hasUpcomingSchedules: 'STAFF_HAS_UPCOMING_SCHEDULES',
} as const;

export const STAFF_MESSAGES = {
  notFound: 'Data staff tidak ditemukan',
  invalidProfesi: 'Jenis Profesi harus Terapis atau Psikolog',
  invalidKeahlian: 'Bidang Keahlian tidak sesuai dengan Jenis Profesi',
  cannotDeleteSelf: 'Anda tidak dapat menghapus akun Anda sendiri',
  cannotDeactivateSelf: 'Anda tidak dapat menonaktifkan akun Anda sendiri',
  cannotAnonymizeSelf: 'Anda tidak dapat menganonimisasi akun Anda sendiri',
  alreadyAnonymized:
    'Akun yang telah dianonimisasi bersifat permanen dan tidak dapat diubah atau diaktifkan kembali.',
  mustDeactivateBeforeAnonymize:
    'Nonaktifkan akun terlebih dahulu (isActive = false) sebelum melakukan anonimisasi data pribadi.',
  hasRelations:
    'Data staff tidak dapat dihapus karena masih terikat pada jadwal pelayanan, ketersediaan, atau log perubahan.',
} as const;

@Injectable()
export class StaffManagementService {
  constructor(
    private readonly repository: StaffManagementRepository,
    @Optional() private readonly authService?: AuthService,
  ) {}

  async list(query: ListStaffQueryDto): Promise<StaffSummaryView[]> {
    const items = await this.repository.listStaff();
    const search = query.search?.trim().toLowerCase();

    return items
      .filter((item) => {
        if (query.status === 'ACTIVE' && !item.isActive) {
          return false;
        }
        if (query.status === 'INACTIVE' && item.isActive) {
          return false;
        }
        if (
          query.jenisProfesi &&
          item.profession?.jenisProfesi !== query.jenisProfesi
        ) {
          return false;
        }
        if (search) {
          const haystack = [
            item.nama,
            item.username,
            item.profession?.jenisProfesi ?? '',
            item.profession?.bidangKeahlian ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(search)) {
            return false;
          }
        }
        return true;
      })
      .map(toStaffSummary);
  }

  async findOne(id: number): Promise<StaffSummaryView> {
    const staff = await this.repository.findStaffById(id);
    if (!staff) {
      throw new NotFoundException(STAFF_MESSAGES.notFound);
    }
    return toStaffSummary(staff);
  }

  async findOneForEdit(id: number): Promise<StaffDetailView> {
    const staff = await this.repository.findStaffById(id);
    if (!staff) {
      throw new NotFoundException(STAFF_MESSAGES.notFound);
    }
    return staff;
  }

  async create(dto: CreateStaffDto): Promise<StaffSummaryView> {
    const { jenisProfesi, bidangKeahlian } = validateProfessionPair(
      dto.jenisProfesi,
      dto.bidangKeahlian,
    );

    const username = dto.username.trim();
    const nik = dto.nik.trim();
    const email = dto.email.trim().toLowerCase();
    const nama = dto.nama.trim();

    const taken = await this.repository.findTakenField({ username, nik, email });
    if (taken) {
      throw new ConflictException(UNIQUE_CONFLICT_MESSAGES[taken]);
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const created = await this.repository.createStaff({
        username,
        nik,
        email,
        nama,
        passwordHash,
        jenisProfesi,
        bidangKeahlian,
      });
      return toStaffSummary(created);
    } catch (error) {
      rethrowUniqueConflict(error);
      throw error;
    }
  }

  async update(
    id: number,
    dto: UpdateStaffDto,
    actor: User,
    sudoVerified = false,
  ): Promise<StaffSummaryView> {
    const existing = await this.repository.findStaffById(id);
    if (!existing) {
      throw new NotFoundException(STAFF_MESSAGES.notFound);
    }

    if (existing.anonymizedAt) {
      throw new BadRequestException(STAFF_MESSAGES.alreadyAnonymized);
    }

    const isDeactivating = dto.isActive === false && existing.isActive;
    if (isDeactivating) {
      if (actor.id === id) {
        throw new BadRequestException(STAFF_MESSAGES.cannotDeactivateSelf);
      }

      const upcomingScheduleCount =
        await this.repository.countUpcomingSchedules(
          existing.profession?.id ?? null,
        );
      if (upcomingScheduleCount > 0) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: STAFF_ERROR_CODES.hasUpcomingSchedules,
          upcomingScheduleCount,
          message: `Akun "${existing.nama}" tidak dapat dinonaktifkan karena masih memiliki ${upcomingScheduleCount} jadwal pelayanan aktif mendatang. Pindahkan atau batalkan jadwal tersebut terlebih dahulu.`,
        });
      }
    }

    const effectiveProfesi =
      dto.jenisProfesi ?? existing.profession?.jenisProfesi;
    const effectiveKeahlian =
      dto.bidangKeahlian ?? existing.profession?.bidangKeahlian ?? undefined;

    if (dto.jenisProfesi !== undefined || dto.bidangKeahlian !== undefined) {
      validateProfessionPair(effectiveProfesi, effectiveKeahlian);
    }

    const taken = await this.repository.findTakenField(
      {
        username: dto.username,
        nik: dto.nik,
        email: dto.email,
      },
      id,
    );
    if (taken) {
      throw new ConflictException(UNIQUE_CONFLICT_MESSAGES[taken]);
    }

    const auditLog = buildStaffUpdateAuditLog(existing, dto, actor, sudoVerified);

    try {
      const updated = await this.repository.updateStaff(
        id,
        {
          nama: dto.nama,
          username: dto.username,
          nik: dto.nik,
          email: dto.email,
          jenisProfesi: dto.jenisProfesi,
          bidangKeahlian: dto.bidangKeahlian,
          isActive: dto.isActive,
        },
        auditLog,
      );
      if (!updated) {
        throw new NotFoundException(STAFF_MESSAGES.notFound);
      }
      if (dto.isActive === false) {
        this.authService?.revokeUserSessions(id);
      }
      return toStaffSummary(updated);
    } catch (error) {
      rethrowUniqueConflict(error);
      throw error;
    }
  }

  async remove(id: number, actor: User): Promise<void> {
    if (actor.id === id) {
      throw new BadRequestException(STAFF_MESSAGES.cannotDeleteSelf);
    }

    const existing = await this.repository.findStaffById(id);
    if (!existing) {
      throw new NotFoundException(STAFF_MESSAGES.notFound);
    }

    const counts = await this.repository.countRelations(
      existing.id,
      existing.profession?.id ?? null,
    );

    const reasons: string[] = [];
    if (counts.schedules > 0) {
      reasons.push(`${counts.schedules} jadwal/riwayat pelayanan`);
    }
    if (counts.availabilities > 0) {
      reasons.push(`${counts.availabilities} data ketersediaan`);
    }
    if (counts.logs > 0) {
      reasons.push(`${counts.logs} log perubahan`);
    }

    if (reasons.length > 0) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: STAFF_ERROR_CODES.hasHistory,
        canDeactivate: existing.isActive,
        relations: counts,
        message: `Akun "${existing.nama}" tidak dapat dihapus permanen karena masih memiliki riwayat (${reasons.join(', ')}). Gunakan opsi Nonaktifkan Akun agar data historis tetap terjaga.`,
      });
    }

    try {
      await this.repository.deleteStaff(id);
      this.authService?.revokeUserSessions(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: STAFF_ERROR_CODES.hasHistory,
          canDeactivate: existing.isActive,
          relations: counts,
          message: STAFF_MESSAGES.hasRelations,
        });
      }
      throw error;
    }
  }

  /**
   * Right to Erasure: overwrites personal identifiers while preserving the user & profession
   * primary keys so historical schedules, availabilities, and audit logs remain intact.
   * Requires the account to already be deactivated (`isActive === false`) and Sudo Mode.
   */
  async anonymize(
    id: number,
    actor: User,
    sudoVerified = false,
  ): Promise<StaffSummaryView> {
    if (actor.id === id) {
      throw new BadRequestException(STAFF_MESSAGES.cannotAnonymizeSelf);
    }

    const existing = await this.repository.findStaffById(id);
    if (!existing) {
      throw new NotFoundException(STAFF_MESSAGES.notFound);
    }

    if (existing.anonymizedAt) {
      throw new ConflictException(STAFF_MESSAGES.alreadyAnonymized);
    }

    if (existing.isActive) {
      throw new BadRequestException(
        STAFF_MESSAGES.mustDeactivateBeforeAnonymize,
      );
    }

    const upcomingScheduleCount = await this.repository.countUpcomingSchedules(
      existing.profession?.id ?? null,
    );
    if (upcomingScheduleCount > 0) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: STAFF_ERROR_CODES.hasUpcomingSchedules,
        upcomingScheduleCount,
        message: `Akun tidak dapat dianonimisasi karena masih memiliki ${upcomingScheduleCount} jadwal pelayanan aktif mendatang.`,
      });
    }

    const suffix = randomBytes(4).toString('hex');
    const anonymizedNama = `Pengguna Dihapus #${existing.id}`;
    const anonymizedUsername = `deleted_user_${existing.id}_${suffix}`;
    const anonymizedEmail = `deleted_${existing.id}_${suffix}@anonymized.local`;
    const passwordHash = await bcrypt.hash(
      randomBytes(32).toString('hex'),
      BCRYPT_ROUNDS,
    );
    const anonymizedAt = new Date();

    const auditMeta = {
      targetUserId: existing.id,
      actor: {
        id: actor.id,
        username: actor.username,
        nama: actor.nama,
        role: actor.role,
      },
      classification: 'SENSITIVE',
      sudoVerified,
      action: 'ANONYMIZED',
    };

    const auditLog: StaffAuditLogInput = {
      actorUserId: actor.id,
      aktivitas: 'STAFF_ANONYMIZE',
      dataSebelum: JSON.stringify({
        ...auditMeta,
        piiRedacted: true,
        isActive: existing.isActive,
      }),
      dataSesudah: JSON.stringify({
        ...auditMeta,
        nama: anonymizedNama,
        isActive: false,
        anonymizedAt: anonymizedAt.toISOString(),
      }),
    };

    const updated = await this.repository.anonymizeStaff(
      id,
      {
        nama: anonymizedNama,
        username: anonymizedUsername,
        email: anonymizedEmail,
        passwordHash,
        anonymizedAt,
      },
      auditLog,
    );

    if (!updated) {
      throw new NotFoundException(STAFF_MESSAGES.notFound);
    }

    this.authService?.revokeUserSessions(id);
    return toStaffSummary(updated);
  }
}

function validateProfessionPair(
  rawProfesi: string | undefined,
  rawKeahlian: string | undefined,
): {
  jenisProfesi: (typeof REGISTRABLE_PROFESI)[number];
  bidangKeahlian: Keahlian;
} {
  const jenisProfesi = REGISTRABLE_PROFESI.find((p) => p === rawProfesi);
  if (!jenisProfesi) {
    throw new BadRequestException(STAFF_MESSAGES.invalidProfesi);
  }
  const bidangKeahlian = KEAHLIAN_BY_PROFESI[jenisProfesi].find(
    (k) => k === rawKeahlian,
  );
  if (!bidangKeahlian) {
    throw new BadRequestException(STAFF_MESSAGES.invalidKeahlian);
  }
  return { jenisProfesi, bidangKeahlian };
}

function rethrowUniqueConflict(error: unknown): void {
  if (!isUniqueConstraintError(error)) {
    return;
  }
  const conflictField = extractUniqueUserField(error);
  throw new ConflictException(
    conflictField
      ? UNIQUE_CONFLICT_MESSAGES[conflictField]
      : 'Data akun sudah terdaftar',
  );
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return '***';
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (local.length === 1) {
    return `*@${domain}`;
  }
  if (local.length === 2) {
    return `${local[0]}*@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

function toStaffSummary(staff: StaffDetailView): StaffSummaryView {
  return {
    id: staff.id,
    username: staff.username,
    email: maskEmail(staff.email),
    nama: staff.nama,
    role: staff.role,
    isActive: staff.isActive,
    anonymizedAt: staff.anonymizedAt,
    profession: staff.profession,
    scheduleCount: staff.scheduleCount,
    upcomingScheduleCount: staff.upcomingScheduleCount,
    availabilityCount: staff.availabilityCount,
    logCount: staff.logCount,
  };
}

const SENSITIVE_UPDATE_FIELDS = new Set(['username', 'nik', 'email', 'isActive']);

function buildStaffUpdateAuditLog(
  existing: StaffDetailView,
  dto: UpdateStaffDto,
  actor: User,
  sudoVerified: boolean,
): StaffAuditLogInput | undefined {
  const before: Record<string, string | boolean | null> = {};
  const after: Record<string, string | boolean | null> = {};
  const changedFields: string[] = [];

  const checkField = (
    field: string,
    prevVal: string | boolean | null,
    nextVal: string | boolean | undefined,
  ) => {
    if (nextVal === undefined || nextVal === prevVal) {
      return;
    }
    changedFields.push(field);
    before[field] = prevVal;
    after[field] = nextVal;
  };

  checkField('nama', existing.nama, dto.nama?.trim());
  checkField('username', existing.username, dto.username?.trim());
  checkField('nik', existing.nik, dto.nik?.trim());
  checkField('email', existing.email, dto.email?.trim().toLowerCase());
  checkField(
    'jenisProfesi',
    existing.profession?.jenisProfesi ?? null,
    dto.jenisProfesi,
  );
  checkField(
    'bidangKeahlian',
    existing.profession?.bidangKeahlian ?? null,
    dto.bidangKeahlian,
  );
  checkField('isActive', existing.isActive, dto.isActive);

  if (changedFields.length === 0) {
    return undefined;
  }

  const isSensitive = changedFields.some((f) => SENSITIVE_UPDATE_FIELDS.has(f));
  const classification = isSensitive ? 'SENSITIVE' : 'ROUTINE';
  const aktivitas: StaffAuditLogInput['aktivitas'] =
    changedFields.length === 1 && changedFields[0] === 'isActive'
      ? dto.isActive === false
        ? 'STAFF_DEACTIVATE'
        : 'STAFF_REACTIVATE'
      : isSensitive
        ? 'STAFF_UPDATE_SENSITIVE'
        : 'STAFF_UPDATE_ROUTINE';

  const meta = {
    targetUserId: existing.id,
    targetUsername: existing.username,
    targetNama: existing.nama,
    actor: {
      id: actor.id,
      username: actor.username,
      nama: actor.nama,
      role: actor.role,
    },
    classification,
    sudoVerified,
    changedFields,
  };

  return {
    actorUserId: actor.id,
    aktivitas,
    dataSebelum: JSON.stringify({ ...meta, values: before }),
    dataSesudah: JSON.stringify({ ...meta, values: after }),
  };
}
