import {
  BadRequestException,
  type CanActivate,
  ConflictException,
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AuthService } from '../auth/auth.service.js';
import {
  type AuthenticatedRequest,
  SUDO_REQUIRED_CODE,
  SUDO_TOKEN_HEADER,
} from '../auth/auth.types.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SudoGuard } from '../auth/guards/sudo.guard.js';
import { TokenRevocationService } from '../auth/token-revocation.service.js';
import { Keahlian, Profesi, Role, type User } from '../users/user.js';
import { StaffManagementController } from './staff-management.controller.js';
import type {
  StaffAuditLogInput,
  StaffDetailView,
  StaffManagementRepository,
  StaffRelationCounts,
} from './staff-management.repository.js';
import {
  maskEmail,
  STAFF_ERROR_CODES,
  STAFF_MESSAGES,
  StaffManagementService,
} from './staff-management.service.js';

class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const role = req.headers['x-test-role'] as User['role'] | undefined;
    if (role) {
      req.user = {
        id: 99,
        username: role.toLowerCase(),
        nik: '3201012345678999',
        email: `${role.toLowerCase()}@bpp.test`,
        nama: role,
        role,
        isActive: true,
        profession:
          role === Role.STAFF
            ? {
                id: 7,
                jenisProfesi: Profesi.PSIKOLOG,
                bidangKeahlian: Keahlian.PSIKOLOG_PENDIDIKAN,
              }
            : null,
      };
    }
    return true;
  }
}

const adminActor: User = {
  id: 99,
  username: 'admin',
  nik: '3201012345678999',
  email: 'admin@bpp.test',
  nama: 'Admin BPP',
  role: Role.ADMIN,
  isActive: true,
  profession: null,
};

function createFakeStaffRepo() {
  let nextId = 10;
  let lastPasswordHash = '';
  const auditLogs: StaffAuditLogInput[] = [];
  const upcomingSchedulesByProf = new Map<number, number>([
    [101, 1],
    [102, 0],
  ]);
  const records = new Map<number, StaffDetailView>([
    [
      1,
      {
        id: 1,
        username: 'dr_siti',
        nik: '3201012345678901',
        email: 'siti@bpp.test',
        nama: 'Siti Rahma',
        role: Role.STAFF,
        isActive: true,
        anonymizedAt: null,
        profession: {
          id: 101,
          jenisProfesi: Profesi.PSIKOLOG,
          bidangKeahlian: Keahlian.PSIKOLOG_PENDIDIKAN,
        },
        scheduleCount: 2,
        upcomingScheduleCount: 1,
        availabilityCount: 0,
        logCount: 0,
      },
    ],
    [
      2,
      {
        id: 2,
        username: 'terapis_budi',
        nik: '3201012345678902',
        email: 'budi@bpp.test',
        nama: 'Budi Santoso',
        role: Role.STAFF,
        isActive: true,
        anonymizedAt: null,
        profession: {
          id: 102,
          jenisProfesi: Profesi.TERAPIS,
          bidangKeahlian: Keahlian.TERAPIS_PERILAKU,
        },
        scheduleCount: 0,
        upcomingScheduleCount: 0,
        availabilityCount: 0,
        logCount: 0,
      },
    ],
  ]);

  const relations = new Map<number, StaffRelationCounts>([
    [1, { schedules: 2, availabilities: 0, logs: 0 }],
    [2, { schedules: 0, availabilities: 0, logs: 0 }],
  ]);

  const repo: StaffManagementRepository = {
    listStaff: vi.fn(async () => [...records.values()]),
    findStaffById: vi.fn(async (id: number) => records.get(id) ?? null),
    findTakenField: vi.fn(async (fields, excludeId?: number) => {
      for (const s of records.values()) {
        if (s.id === excludeId) continue;
        if (fields.username && s.username === fields.username.trim()) {
          return 'username';
        }
        if (fields.nik && s.nik === fields.nik.trim()) {
          return 'nik';
        }
        if (fields.email && s.email === fields.email.trim().toLowerCase()) {
          return 'email';
        }
      }
      return null;
    }),
    createStaff: vi.fn(async (input) => {
      lastPasswordHash = input.passwordHash;
      const id = nextId++;
      const view: StaffDetailView = {
        id,
        username: input.username,
        nik: input.nik,
        email: input.email,
        nama: input.nama,
        role: Role.STAFF,
        isActive: true,
        anonymizedAt: null,
        profession: {
          id: id + 100,
          jenisProfesi: input.jenisProfesi,
          bidangKeahlian: input.bidangKeahlian,
        },
        scheduleCount: 0,
        upcomingScheduleCount: 0,
        availabilityCount: 0,
        logCount: 0,
      };
      records.set(id, view);
      relations.set(id, { schedules: 0, availabilities: 0, logs: 0 });
      upcomingSchedulesByProf.set(id + 100, 0);
      return view;
    }),
    updateStaff: vi.fn(async (id, input, auditLog?: StaffAuditLogInput) => {
      const existing = records.get(id);
      if (!existing) return null;
      const updated: StaffDetailView = {
        ...existing,
        nama: input.nama ?? existing.nama,
        username: input.username ?? existing.username,
        nik: input.nik ?? existing.nik,
        email: input.email ?? existing.email,
        isActive: input.isActive ?? existing.isActive,
        profession: existing.profession
          ? {
              ...existing.profession,
              jenisProfesi: input.jenisProfesi ?? existing.profession.jenisProfesi,
              bidangKeahlian:
                input.bidangKeahlian ?? existing.profession.bidangKeahlian,
            }
          : null,
      };
      records.set(id, updated);
      if (auditLog) {
        auditLogs.push(auditLog);
      }
      return updated;
    }),
    anonymizeStaff: vi.fn(async (id, input, auditLog: StaffAuditLogInput) => {
      const existing = records.get(id);
      if (!existing) return null;
      const updated: StaffDetailView = {
        ...existing,
        nama: input.nama,
        username: input.username,
        email: input.email,
        nik: null,
        isActive: false,
        anonymizedAt: input.anonymizedAt.toISOString(),
      };
      records.set(id, updated);
      auditLogs.push(auditLog);
      return updated;
    }),
    countUpcomingSchedules: vi.fn(async (professionId: number | null) =>
      professionId === null ? 0 : (upcomingSchedulesByProf.get(professionId) ?? 0),
    ),
    countRelations: vi.fn(
      async (userId: number) =>
        relations.get(userId) ?? { schedules: 0, availabilities: 0, logs: 0 },
    ),
    deleteStaff: vi.fn(async (id: number) => {
      records.delete(id);
    }),
  };

  return {
    repo,
    records,
    auditLogs,
    upcomingSchedulesByProf,
    getLastPasswordHash: () => lastPasswordHash,
  };
}

describe('StaffManagementService', () => {
  it('hashes passwords with bcrypt, excludes password from response, and validates profession pairing', async () => {
    const { repo, getLastPasswordHash } = createFakeStaffRepo();
    const service = new StaffManagementService(repo);

    await expect(
      service.create({
        nama: 'Invalid Pair',
        username: 'invalid_pair',
        nik: '3201012345678910',
        email: 'invalid@bpp.test',
        password: 'password123',
        jenisProfesi: Profesi.TERAPIS,
        bidangKeahlian: Keahlian.PSIKOLOG_PENDIDIKAN,
      }),
    ).rejects.toThrow(new BadRequestException(STAFF_MESSAGES.invalidKeahlian));

    const created = await service.create({
      nama: 'Dina Kartika',
      username: 'dina_k',
      nik: '3201012345678911',
      email: 'dina@bpp.test',
      password: 'password123',
      jenisProfesi: Profesi.PSIKOLOG,
      bidangKeahlian: Keahlian.PSIKOLOG_REMAJA_DAN_DEWASA,
    });

    expect('password' in created).toBe(false);
    expect('nik' in created).toBe(false);
    expect(created.email).toBe('di***@bpp.test');
    expect(await bcrypt.compare('password123', getLastPasswordHash())).toBe(true);
  });

  it('hides NIK completely and masks email on list/preview, exposing full data only for edit', async () => {
    const { repo } = createFakeStaffRepo();
    const service = new StaffManagementService(repo);

    expect(maskEmail('a@bpp.test')).toBe('*@bpp.test');
    expect(maskEmail('ab@bpp.test')).toBe('a*@bpp.test');
    expect(maskEmail('siti@bpp.test')).toBe('si***@bpp.test');

    const listed = await service.list({});
    expect(listed).toHaveLength(2);
    expect('nik' in listed[0]).toBe(false);
    expect(listed[0].email).toBe('si***@bpp.test');

    // Search must not match raw NIK or raw email
    expect(await service.list({ search: '3201012345678901' })).toHaveLength(0);
    expect(await service.list({ search: 'siti@bpp.test' })).toHaveLength(0);
    expect(await service.list({ search: 'Siti' })).toHaveLength(1);

    const preview = await service.findOne(1);
    expect('nik' in preview).toBe(false);
    expect(preview.email).toBe('si***@bpp.test');

    const editData = await service.findOneForEdit(1);
    expect(editData.nik).toBe('3201012345678901');
    expect(editData.email).toBe('siti@bpp.test');
  });

  it('rejects duplicate NIK/username/email, prevents self-delete, and returns structured conflict for staff with history', async () => {
    const { repo } = createFakeStaffRepo();
    const revokeUserSessions = vi.fn();
    const fakeAuth = { revokeUserSessions } as unknown as AuthService;
    const service = new StaffManagementService(repo, fakeAuth);

    await expect(
      service.create({
        nama: 'Duplikat NIK',
        username: 'unik_user',
        nik: '3201012345678901',
        email: 'unik@bpp.test',
        password: 'password123',
        jenisProfesi: Profesi.TERAPIS,
        bidangKeahlian: Keahlian.TERAPIS_PEDAGOGI,
      }),
    ).rejects.toThrow(new ConflictException('NIK sudah terdaftar'));

    await expect(service.remove(adminActor.id, adminActor)).rejects.toThrow(
      new BadRequestException(STAFF_MESSAGES.cannotDeleteSelf),
    );

    await expect(service.remove(1, adminActor)).rejects.toMatchObject({
      response: {
        code: STAFF_ERROR_CODES.hasHistory,
        canDeactivate: true,
      },
    });
    await expect(service.remove(2, adminActor)).resolves.toBeUndefined();
    expect(revokeUserSessions).toHaveBeenCalledWith(2);
  });

  it('blocks deactivation when staff has upcoming active schedules, revokes sessions on deactivation, and supports Right-to-Erasure anonymization', async () => {
    const { repo, upcomingSchedulesByProf, auditLogs, records } =
      createFakeStaffRepo();
    const revokeUserSessions = vi.fn();
    const fakeAuth = { revokeUserSessions } as unknown as AuthService;
    const service = new StaffManagementService(repo, fakeAuth);

    // Staff #1 still has 1 upcoming schedule -> 409 STAFF_HAS_UPCOMING_SCHEDULES
    await expect(
      service.update(1, { isActive: false }, adminActor, true),
    ).rejects.toMatchObject({
      response: {
        code: STAFF_ERROR_CODES.hasUpcomingSchedules,
        upcomingScheduleCount: 1,
      },
    });
    expect(revokeUserSessions).not.toHaveBeenCalled();

    // Cannot anonymize while still active
    await expect(service.anonymize(1, adminActor, true)).rejects.toThrow(
      new BadRequestException(STAFF_MESSAGES.mustDeactivateBeforeAnonymize),
    );

    // Clear upcoming schedule -> deactivation succeeds & immediately revokes sessions
    upcomingSchedulesByProf.set(101, 0);
    const deactivated = await service.update(
      1,
      { isActive: false },
      adminActor,
      true,
    );
    expect(deactivated.isActive).toBe(false);
    expect(revokeUserSessions).toHaveBeenCalledWith(1);
    expect(auditLogs[auditLogs.length - 1].aktivitas).toBe('STAFF_DEACTIVATE');

    // Status filter works
    expect(await service.list({ status: 'ACTIVE' })).toHaveLength(1);
    expect(await service.list({ status: 'INACTIVE' })).toHaveLength(1);

    // Anonymize deactivated staff #1 without deleting ID
    const anonymized = await service.anonymize(1, adminActor, true);
    expect(anonymized.id).toBe(1);
    expect(anonymized.nama).toBe('Pengguna Dihapus #1');
    expect(anonymized.isActive).toBe(false);
    expect(anonymized.anonymizedAt).not.toBeNull();
    expect(records.get(1)?.nik).toBeNull();
    expect(records.get(1)?.email).toMatch(/^deleted_1_[0-9a-f]{8}@anonymized\.local$/);
    expect(auditLogs[auditLogs.length - 1].aktivitas).toBe('STAFF_ANONYMIZE');
    expect(auditLogs[auditLogs.length - 1].dataSebelum).not.toContain('3201012345678901');

    // Cannot reactivate or re-anonymize an anonymized account
    await expect(
      service.update(1, { isActive: true }, adminActor, true),
    ).rejects.toThrow(new BadRequestException(STAFF_MESSAGES.alreadyAnonymized));
    await expect(service.anonymize(1, adminActor, true)).rejects.toThrow(
      new ConflictException(STAFF_MESSAGES.alreadyAnonymized),
    );
  });
});

describe('StaffManagementController (HTTP RBAC, Sudo Mode & validation)', () => {
  let app: INestApplication<App>;
  let authService: AuthService;
  let jwtService: JwtService;
  let auditLogs: StaffAuditLogInput[];
  let upcomingSchedulesByProf: Map<number, number>;

  beforeAll(async () => {
    const fake = createFakeStaffRepo();
    auditLogs = fake.auditLogs;
    upcomingSchedulesByProf = fake.upcomingSchedulesByProf;
    jwtService = new JwtService({ secret: 'staff-sudo-test-secret' });
    const configService = {
      get: vi.fn(() => undefined),
    } as unknown as ConfigService;
    authService = new AuthService(
      jwtService,
      configService,
      new TokenRevocationService(),
    );

    const moduleRef = await Test.createTestingModule({
      controllers: [StaffManagementController],
      providers: [
        {
          provide: StaffManagementService,
          useValue: new StaffManagementService(fake.repo, authService),
        },
        { provide: AuthService, useValue: authService },
        SudoGuard,
        { provide: APP_GUARD, useClass: TestAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it.each([Role.OWNER, Role.STAFF])(
    'forbids %s from accessing /admin/staff with 403',
    async (role) => {
      await http().get('/admin/staff').set('x-test-role', role).expect(403);
      await http().get('/admin/staff/1/edit').set('x-test-role', role).expect(403);
      await http()
        .post('/admin/staff')
        .set('x-test-role', role)
        .send({})
        .expect(403);
      await http().delete('/admin/staff/2').set('x-test-role', role).expect(403);
    },
  );

  it('allows ADMIN to list (masked), inspect edit detail (full), reject password change, create, and delete unlinked staff', async () => {
    const listRes = await http()
      .get('/admin/staff?jenisProfesi=PSIKOLOG')
      .set('x-test-role', Role.ADMIN)
      .expect(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].password).toBeUndefined();
    expect(listRes.body[0].nik).toBeUndefined();
    expect(listRes.body[0].email).toBe('si***@bpp.test');

    const previewRes = await http()
      .get('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .expect(200);
    expect(previewRes.body.nik).toBeUndefined();
    expect(previewRes.body.email).toBe('si***@bpp.test');

    const editRes = await http()
      .get('/admin/staff/1/edit')
      .set('x-test-role', Role.ADMIN)
      .expect(200);
    expect(editRes.body.nik).toBe('3201012345678901');
    expect(editRes.body.email).toBe('siti@bpp.test');
    expect(editRes.body.password).toBeUndefined();

    // Admin cannot change another staff's password via PATCH /admin/staff/:id
    await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .send({ nama: 'Siti Updated', password: 'newpassword123' })
      .expect(400);

    // Updating non-password fields works and returns summary view
    const updatedRes = await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .send({ nama: 'Siti Rahma, M.Psi' })
      .expect(200);
    expect(updatedRes.body.nama).toBe('Siti Rahma, M.Psi');
    expect(updatedRes.body.nik).toBeUndefined();
    expect(updatedRes.body.email).toBe('si***@bpp.test');

    // Invalid NIK (< 16 digits) returns 400
    await http()
      .post('/admin/staff')
      .set('x-test-role', Role.ADMIN)
      .send({
        nama: 'Staff Uji',
        username: 'staff_uji',
        nik: '12345',
        email: 'uji@bpp.test',
        password: 'password123',
        jenisProfesi: Profesi.TERAPIS,
        bidangKeahlian: Keahlian.TERAPIS_PEDAGOGI,
      })
      .expect(400);

    const createdRes = await http()
      .post('/admin/staff')
      .set('x-test-role', Role.ADMIN)
      .send({
        nama: 'Staff Uji',
        username: 'staff_uji',
        nik: '3201012345678955',
        email: 'uji@bpp.test',
        password: 'password123',
        jenisProfesi: Profesi.TERAPIS,
        bidangKeahlian: Keahlian.TERAPIS_PEDAGOGI,
      })
      .expect(201);
    expect(createdRes.body.password).toBeUndefined();
    expect(createdRes.body.nik).toBeUndefined();
    expect(createdRes.body.email).toBe('uj***@bpp.test');

    await http()
      .delete(`/admin/staff/${createdRes.body.id}`)
      .set('x-test-role', Role.ADMIN)
      .expect(204);
  });

  it('allows routine updates without Sudo Mode and records a routine audit log', async () => {
    const beforeCount = auditLogs.length;

    const res = await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .send({
        nama: 'dr. Siti Rahma, M.Psi',
        bidangKeahlian: Keahlian.PSIKOLOG_KLINIS_ANAK_DAN_REMAJA,
      })
      .expect(200);

    expect(res.body.nama).toBe('dr. Siti Rahma, M.Psi');
    expect(res.body.profession.bidangKeahlian).toBe(
      Keahlian.PSIKOLOG_KLINIS_ANAK_DAN_REMAJA,
    );

    expect(auditLogs).toHaveLength(beforeCount + 1);
    const latestLog = auditLogs[auditLogs.length - 1];
    expect(latestLog.actorUserId).toBe(99);
    expect(latestLog.aktivitas).toBe('STAFF_UPDATE_ROUTINE');
    const afterData = JSON.parse(latestLog.dataSesudah) as {
      classification: string;
      sudoVerified: boolean;
      changedFields: string[];
    };
    expect(afterData.classification).toBe('ROUTINE');
    expect(afterData.sudoVerified).toBe(false);
    expect(afterData.changedFields).toEqual(['nama', 'bidangKeahlian']);
  });

  it('requires valid 15-minute Sudo Mode for sensitive fields (email, nik, username, role, isActive) and records sensitive audit log', async () => {
    // Without sudo token -> 403 SUDO_REQUIRED for email, nik, username, role, isActive
    for (const payload of [
      { email: 'siti.baru@bpp.test' },
      { nik: '3201012345678988' },
      { username: 'dr_siti_baru' },
      { role: Role.OWNER },
      { isActive: false },
    ]) {
      const blocked = await http()
        .patch('/admin/staff/1')
        .set('x-test-role', Role.ADMIN)
        .send(payload)
        .expect(403);
      expect(blocked.body.code).toBe(SUDO_REQUIRED_CODE);
    }

    // Expired sudo token -> 403 SUDO_REQUIRED
    const expiredSudoToken = await jwtService.signAsync(
      { sub: 99, role: Role.ADMIN, purpose: 'sudo', jti: 'expired-jti' },
      { expiresIn: -10 },
    );
    const expiredRes = await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .set(SUDO_TOKEN_HEADER, expiredSudoToken)
      .send({ email: 'siti.baru@bpp.test' })
      .expect(403);
    expect(expiredRes.body.code).toBe(SUDO_REQUIRED_CODE);

    // Sudo token belonging to a different user -> 403 SUDO_REQUIRED
    const otherAdminSudo = await authService.issueSudoToken({
      ...adminActor,
      id: 100,
    });
    await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .set(SUDO_TOKEN_HEADER, otherAdminSudo.sudoToken)
      .send({ email: 'siti.baru@bpp.test' })
      .expect(403);

    // Valid sudo token via X-Sudo-Token header -> 200 + SENSITIVE audit log
    const validSudo = await authService.issueSudoToken(adminActor);
    const beforeCount = auditLogs.length;

    const updatedByHeader = await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .set(SUDO_TOKEN_HEADER, validSudo.sudoToken)
      .send({ email: 'siti.baru@bpp.test', nik: '3201012345678988' })
      .expect(200);
    expect(updatedByHeader.body.email).toBe('si***@bpp.test');

    expect(auditLogs).toHaveLength(beforeCount + 1);
    const sensitiveLog = auditLogs[auditLogs.length - 1];
    expect(sensitiveLog.aktivitas).toBe('STAFF_UPDATE_SENSITIVE');
    const sensitiveAfter = JSON.parse(sensitiveLog.dataSesudah) as {
      classification: string;
      sudoVerified: boolean;
      changedFields: string[];
      values: Record<string, string>;
    };
    expect(sensitiveAfter.classification).toBe('SENSITIVE');
    expect(sensitiveAfter.sudoVerified).toBe(true);
    expect(sensitiveAfter.changedFields).toEqual(['nik', 'email']);
    expect(sensitiveAfter.values.email).toBe('siti.baru@bpp.test');

    // Valid sudo token via HttpOnly cookie -> 200 (subsequent sensitive edit within 15 min)
    await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .set('Cookie', [`sudo_token=${validSudo.sudoToken}`])
      .send({ username: 'dr_siti_baru' })
      .expect(200);

    // Anonymize endpoint requires Sudo Mode (403 without token)
    const anonBlocked = await http()
      .post('/admin/staff/1/anonymize')
      .set('x-test-role', Role.ADMIN)
      .expect(403);
    expect(anonBlocked.body.code).toBe(SUDO_REQUIRED_CODE);

    // Deactivation rejected with 409 when upcoming schedules exist
    const deactivateBlocked = await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .set(SUDO_TOKEN_HEADER, validSudo.sudoToken)
      .send({ isActive: false })
      .expect(409);
    expect(deactivateBlocked.body.code).toBe(
      STAFF_ERROR_CODES.hasUpcomingSchedules,
    );

    // Clear upcoming schedule -> deactivate -> anonymize with valid sudo token
    upcomingSchedulesByProf.set(101, 0);
    const deactivatedRes = await http()
      .patch('/admin/staff/1')
      .set('x-test-role', Role.ADMIN)
      .set(SUDO_TOKEN_HEADER, validSudo.sudoToken)
      .send({ isActive: false })
      .expect(200);
    expect(deactivatedRes.body.isActive).toBe(false);

    const anonymizedRes = await http()
      .post('/admin/staff/1/anonymize')
      .set('x-test-role', Role.ADMIN)
      .set(SUDO_TOKEN_HEADER, validSudo.sudoToken)
      .expect(200);
    expect(anonymizedRes.body.nama).toBe('Pengguna Dihapus #1');
    expect(anonymizedRes.body.isActive).toBe(false);
    expect(anonymizedRes.body.anonymizedAt).not.toBeNull();
  });
});
