import {
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  type INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import type { Request } from 'express';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { Role, type User } from '../users/user.js';
import {
  type CreateUserInput,
  UsersRepository,
} from '../users/users.repository.js';
import { AuthModule } from './auth.module.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { CredentialsService } from './credentials.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Roles } from './decorators/roles.decorator.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { extractAccessTokenFromCookie, JwtStrategy } from './jwt.strategy.js';
import { TokenRevocationService } from './token-revocation.service.js';

@Controller('rbac-test')
class RbacTestController {
  @Roles(Role.ADMIN)
  @Get('admin-only')
  adminOnly(@CurrentUser() user: User) {
    return { ok: true, role: user.role };
  }

  @Roles(Role.ADMIN, Role.OWNER)
  @Get('management')
  management(@CurrentUser() user: User) {
    return { ok: true, role: user.role };
  }
}

describe('Authentication & Multi-Role RBAC', () => {
  describe('extractAccessTokenFromCookie', () => {
    it('extracts access_token from cookie header', () => {
      const req = {
        headers: {
          cookie: 'theme=dark; access_token=header.payload.sig; foo=bar',
        },
      } as Request;

      expect(extractAccessTokenFromCookie(req)).toBe('header.payload.sig');
    });

    it('returns null when cookie header or access_token is missing', () => {
      expect(extractAccessTokenFromCookie({ headers: {} } as Request)).toBeNull();
      expect(
        extractAccessTokenFromCookie({
          headers: { cookie: 'other=value' },
        } as Request),
      ).toBeNull();
    });
  });

  describe('CredentialsService', () => {
    it('hashes password with bcrypt on register, enforces uniqueness on username/nik/email only, and verifies credentials', async () => {
      const stored: { user: User; passwordHash: string }[] = [];
      const usersRepository = {
        findTakenField: vi.fn(
          async (fields: { username: string; nik: string; email: string }) => {
            if (stored.some((entry) => entry.user.username === fields.username)) {
              return 'username' as const;
            }
            if (stored.some((entry) => entry.user.nik === fields.nik)) {
              return 'nik' as const;
            }
            if (stored.some((entry) => entry.user.email === fields.email)) {
              return 'email' as const;
            }
            return null;
          },
        ),
        create: vi.fn(async (data: CreateUserInput) => {
          const user: User = {
            id: Number(stored.length + 1),
            username: data.username,
            nik: data.nik,
            email: data.email,
            nama: data.nama,
            role: Role.STAFF,
            isActive: true,
            profession: null,
          };
          stored.push({ user, passwordHash: data.passwordHash });
          return user;
        }),
        findCredentials: vi.fn(async (username: string) => {
          return (
            stored.find((entry) => entry.user.username === username) ?? null
          );
        }),
        updatePasswordHash: vi.fn(async () => undefined),
      } as unknown as UsersRepository;

      const service = new CredentialsService(usersRepository);

      const registered = await service.register({
        username: 'budi',
        nik: '3201012345678901',
        email: '  Budi@Example.COM ',
        nama: 'Budi Santoso',
        password: 'secret1234',
        jenisProfesi: 'TERAPIS',
        bidangKeahlian: 'TERAPIS_PERILAKU',
      });
      expect(registered).toEqual({
        id: 1,
        username: 'budi',
        nik: '3201012345678901',
        email: 'budi@example.com',
        nama: 'Budi Santoso',
        role: Role.STAFF,
        isActive: true,
        profession: null,
      });
      expect(stored[0].passwordHash).not.toBe('secret1234');
      expect(await bcrypt.compare('secret1234', stored[0].passwordHash)).toBe(
        true,
      );

      // Duplicate nama is allowed when username, nik, and email are unique
      const sameNameUser = await service.register({
        username: 'budi2',
        nik: '3201012345678902',
        email: 'budi2@example.com',
        nama: 'Budi Santoso',
        password: 'secret1234',
        jenisProfesi: 'TERAPIS',
        bidangKeahlian: 'TERAPIS_PERILAKU',
      });
      expect(sameNameUser.nama).toBe('Budi Santoso');

      // Duplicate username -> 409
      await expect(
        service.register({
          username: 'budi',
          nik: '3201012345678999',
          email: 'other@example.com',
          nama: 'Other Name',
          password: 'secret1234',
          jenisProfesi: 'TERAPIS',
          bidangKeahlian: 'TERAPIS_PERILAKU',
        }),
      ).rejects.toThrow(new ConflictException('Username sudah digunakan'));

      // Duplicate nik -> 409
      await expect(
        service.register({
          username: 'otheruser',
          nik: '3201012345678901',
          email: 'other@example.com',
          nama: 'Other Name',
          password: 'secret1234',
          jenisProfesi: 'TERAPIS',
          bidangKeahlian: 'TERAPIS_PERILAKU',
        }),
      ).rejects.toThrow(new ConflictException('NIK sudah terdaftar'));

      // Duplicate email (case-insensitive) -> 409
      await expect(
        service.register({
          username: 'otheruser',
          nik: '3201012345678999',
          email: 'BUDI@example.com',
          nama: 'Other Name',
          password: 'secret1234',
          jenisProfesi: 'TERAPIS',
          bidangKeahlian: 'TERAPIS_PERILAKU',
        }),
      ).rejects.toThrow(new ConflictException('Email sudah terdaftar'));

      expect(await service.verify('budi', 'secret1234')).toEqual(registered);
      expect(await service.verify('budi', 'wrong-pass')).toBeNull();
      expect(await service.verify('unknown', 'secret1234')).toBeNull();

      // Deactivated account is rejected on login even with valid password
      stored[0].user.isActive = false;
      await expect(service.verify('budi', 'secret1234')).rejects.toThrow(
        UnauthorizedException,
      );
      stored[0].user.isActive = true;
    });

    it('maps Prisma P2002 and Postgres 23505 unique errors on create to 409 ConflictException', async () => {
      const createMock = vi
        .fn()
        .mockRejectedValueOnce({
          code: 'P2002',
          meta: { target: ['nik'] },
        })
        .mockRejectedValueOnce({
          kind: 'sql_query',
          sqlState: '23505',
          constraint: 'Users_email_key',
        });

      const usersRepository = {
        findTakenField: vi.fn(async () => null),
        create: createMock,
      } as unknown as UsersRepository;

      const service = new CredentialsService(usersRepository);

      await expect(
        service.register({
          username: 'race1',
          nik: '3201012345678901',
          email: 'race1@example.com',
          nama: 'Race One',
          password: 'secret1234',
          jenisProfesi: 'TERAPIS',
          bidangKeahlian: 'TERAPIS_PERILAKU',
        }),
      ).rejects.toThrow(new ConflictException('NIK sudah terdaftar'));

      await expect(
        service.register({
          username: 'race2',
          nik: '3201012345678902',
          email: 'race2@example.com',
          nama: 'Race Two',
          password: 'secret1234',
          jenisProfesi: 'TERAPIS',
          bidangKeahlian: 'TERAPIS_PERILAKU',
        }),
      ).rejects.toThrow(new ConflictException('Email sudah terdaftar'));
    });
  });

  describe('JwtStrategy & TokenRevocationService', () => {
    it('loads user from repository, attaches authToken metadata, and rejects revoked tokens', async () => {
      const user: User = {
        id: 42,
        username: 'owner1',
        nik: '3201012345678942',
        email: 'owner1@example.com',
        nama: 'Owner Satu',
        role: Role.OWNER,
        isActive: true,
        profession: null,
      };
      const usersRepository = {
        findById: vi.fn(async (id: number) => (id === 42 ? user : null)),
      } as unknown as UsersRepository;
      const configService = {
        get: vi.fn(() => 'test-secret'),
      } as unknown as ConfigService;
      const revocationService = new TokenRevocationService();

      const strategy = new JwtStrategy(
        configService,
        usersRepository,
        revocationService,
      );
      const req = {} as AuthenticatedRequest;
      const payload = {
        sub: 42,
        username: 'owner1',
        role: Role.OWNER,
        profession: null,
        jti: 'token-123',
        exp: Math.floor(Date.now() / 1000) + 3600,
      };

      const validated = await strategy.validate(req, payload);
      expect(validated).toEqual(user);
      expect(req.authToken).toEqual({ jti: 'token-123', exp: payload.exp });

      revocationService.revoke(payload.jti, payload.exp);
      await expect(strategy.validate(req, payload)).rejects.toThrow(
        UnauthorizedException,
      );

      // Per-user session revocation immediately blocks active tokens for that user
      const freshPayload = { ...payload, jti: 'token-456', iat: Math.floor(Date.now() / 1000) };
      revocationService.registerToken(42, freshPayload.jti, Date.now() + 3600_000);
      await expect(strategy.validate(req, freshPayload)).resolves.toEqual(user);

      revocationService.revokeUserSessions(42);
      await expect(strategy.validate(req, freshPayload)).rejects.toThrow(
        UnauthorizedException,
      );

      // Token registered after reactivation succeeds while old token remains revoked
      const reactivatedPayload = { ...payload, jti: 'token-789', iat: Math.floor(Date.now() / 1000) };
      revocationService.registerToken(42, reactivatedPayload.jti, Date.now() + 3600_000);
      await expect(strategy.validate(req, reactivatedPayload)).resolves.toEqual(user);
      await expect(strategy.validate(req, freshPayload)).rejects.toThrow(
        UnauthorizedException,
      );

      // Inactive DB user is always rejected with 401
      user.isActive = false;
      await expect(strategy.validate(req, reactivatedPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      user.isActive = true;
    });
  });

  describe('RolesGuard', () => {
    const createContext = (user?: User) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user }),
        }),
      }) as Parameters<RolesGuard['canActivate']>[0];

    it('allows access when no roles metadata is set', () => {
      const reflector = {
        getAllAndOverride: vi.fn(() => undefined),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(
        guard.canActivate(
          createContext({
            id: 1,
            username: 'staff',
            nik: '3201012345678903',
            email: 'staff@example.com',
            nama: 'Staff',
            role: Role.STAFF,
            isActive: true,
            profession: null,
          }),
        ),
      ).toBe(true);
    });

    it('enforces multi-role permissions across ADMIN, OWNER, and STAFF', () => {
      const reflector = {
        getAllAndOverride: vi.fn(() => [Role.ADMIN, Role.OWNER]),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(
        guard.canActivate(
          createContext({
            id: 1,
            username: 'admin',
            nik: '3201012345678901',
            email: 'admin@example.com',
            nama: 'Admin',
            role: Role.ADMIN,
            isActive: true,
            profession: null,
          }),
        ),
      ).toBe(true);

      expect(
        guard.canActivate(
          createContext({
            id: 2,
            username: 'owner',
            nik: '3201012345678902',
            email: 'owner@example.com',
            nama: 'Owner',
            role: Role.OWNER,
            isActive: true,
            profession: null,
          }),
        ),
      ).toBe(true);

      expect(() =>
        guard.canActivate(
          createContext({
            id: 3,
            username: 'staff',
            nik: '3201012345678903',
            email: 'staff@example.com',
            nama: 'Staff',
            role: Role.STAFF,
            isActive: true,
            profession: null,
          }),
        ),
      ).toThrow(ForbiddenException);

      expect(() => guard.canActivate(createContext(undefined))).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('HTTP auth & RBAC pipeline', () => {
    let app: INestApplication<App>;
    let seededUsers: Record<
      string,
      { user: User; passwordHash: string }
    >;
    let mockUsersRepository: {
      findById: ReturnType<typeof vi.fn>;
      findCredentials: ReturnType<typeof vi.fn>;
      findPasswordHash: ReturnType<typeof vi.fn>;
      findTakenField: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      updatePasswordHash: ReturnType<typeof vi.fn>;
    };

    beforeAll(async () => {
      const passwordHash = await bcrypt.hash('password123', 4);
      seededUsers = {
        admin: {
          user: {
            id: 1,
            username: 'admin',
            nik: '3201012345678901',
            email: 'admin@bpp.test',
            nama: 'Admin BPP',
            role: Role.ADMIN,
            isActive: true,
            profession: null,
          },
          passwordHash,
        },
        owner: {
          user: {
            id: 2,
            username: 'owner',
            nik: '3201012345678902',
            email: 'owner@bpp.test',
            nama: 'Owner BPP',
            role: Role.OWNER,
            isActive: true,
            profession: null,
          },
          passwordHash,
        },
        staff: {
          user: {
            id: 3,
            username: 'staff',
            nik: '3201012345678903',
            email: 'staff@bpp.test',
            nama: 'Staff BPP',
            role: Role.STAFF,
            isActive: true,
            profession: null,
          },
          passwordHash,
        },
      };

      mockUsersRepository = {
        findById: vi.fn(async (id: string) => {
          const found = Object.values(seededUsers).find(
            (entry) => entry.user.id === Number(id),
          );
          return found?.user ?? null;
        }),
        findCredentials: vi.fn(async (username: string) => {
          return seededUsers[username] ?? null;
        }),
        findPasswordHash: vi.fn(async (id: number) => {
          const found = Object.values(seededUsers).find(
            (entry) => entry.user.id === Number(id),
          );
          return found?.passwordHash ?? null;
        }),
        findTakenField: vi.fn(async () => null),
        create: vi.fn(async (data: CreateUserInput) => ({
          id: 4,
          username: data.username,
          nik: data.nik,
          email: data.email,
          nama: data.nama,
          role: data.role ?? Role.STAFF,
          isActive: true,
          profession: { id: 1, ...data.profession },
        })),
        updatePasswordHash: vi.fn(async () => undefined),
      };

      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                JWT_SECRET: 'unit-test-jwt-secret',
                JWT_EXPIRES_IN: '1h',
              }),
            ],
          }),
          AuthModule,
        ],
        controllers: [RbacTestController],
        providers: [
          { provide: APP_GUARD, useClass: JwtAuthGuard },
          { provide: APP_GUARD, useClass: RolesGuard },
        ],
      })
        .overrideProvider(UsersRepository)
        .useValue(mockUsersRepository)
        .compile();

      app = moduleRef.createNestApplication();
      app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    it('validates nik (16 digits) and email on POST /auth/sign-up and returns normalized user', async () => {
      // Invalid NIK (too short / non-numeric)
      const invalidNikRes = await request(app.getHttpServer())
        .post('/auth/sign-up')
        .send({
          username: 'newstaff',
          nik: '12345',
          email: 'newstaff@bpp.test',
          nama: 'New Staff',
          password: 'password123',
          jenisProfesi: 'PSIKOLOG',
          bidangKeahlian: 'PSIKOLOG_PENDIDIKAN',
        })
        .expect(400);
      expect(invalidNikRes.body.message).toContain('NIK must be 16 digits');

      // Invalid email
      await request(app.getHttpServer())
        .post('/auth/sign-up')
        .send({
          username: 'newstaff',
          nik: '3201012345678904',
          email: 'not-an-email',
          nama: 'New Staff',
          password: 'password123',
          jenisProfesi: 'PSIKOLOG',
          bidangKeahlian: 'PSIKOLOG_PENDIDIKAN',
        })
        .expect(400);

      // Valid sign-up with padded/uppercase email and padded nik
      const signUpRes = await request(app.getHttpServer())
        .post('/auth/sign-up')
        .send({
          username: 'newstaff',
          nik: ' 3201012345678904 ',
          email: '  NewStaff@BPP.Test ',
          nama: 'New Staff',
          password: 'password123',
          jenisProfesi: 'PSIKOLOG',
          bidangKeahlian: 'PSIKOLOG_PENDIDIKAN',
        })
        .expect(201);

      expect(signUpRes.body.user).toEqual({
        id: 4,
        username: 'newstaff',
        nik: '3201012345678904',
        email: 'newstaff@bpp.test',
        nama: 'New Staff',
        role: Role.STAFF,
        isActive: true,
        profession: {
          id: 1,
          jenisProfesi: 'PSIKOLOG',
          bidangKeahlian: 'PSIKOLOG_PENDIDIKAN',
        },
      });
      expect(typeof signUpRes.body.accessToken).toBe('string');
      expect(mockUsersRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'newstaff',
          nik: '3201012345678904',
          email: 'newstaff@bpp.test',
          nama: 'New Staff',
        }),
      );
    });

    it('supports login, GET /auth/me (cookie & Bearer), multi-role RBAC, and revoking logout', async () => {
      // Unauthenticated GET /auth/me fails with 401
      await request(app.getHttpServer()).get('/auth/me').expect(401);

      // Admin login returns user + accessToken and sets HttpOnly cookie
      const adminLogin = await request(app.getHttpServer())
        .post('/auth/sign-in')
        .send({ username: 'admin', password: 'password123' })
        .expect(200);

      expect(adminLogin.body.user).toEqual(seededUsers.admin.user);
      expect(typeof adminLogin.body.accessToken).toBe('string');
      const setCookieHeader = adminLogin.headers['set-cookie'];
      const adminCookies = Array.isArray(setCookieHeader)
        ? setCookieHeader
        : setCookieHeader
          ? [setCookieHeader]
          : [];
      expect(adminCookies.some((c: string) => c.startsWith('access_token='))).toBe(
        true,
      );

      // GET /auth/me works with cookie
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', adminCookies)
        .expect(200)
        .expect(seededUsers.admin.user);

      // GET /auth/me works with Bearer token
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .expect(200)
        .expect(seededUsers.admin.user);

      // Admin passes both single-role and multi-role RBAC endpoints
      await request(app.getHttpServer())
        .get('/rbac-test/admin-only')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .expect(200)
        .expect({ ok: true, role: Role.ADMIN });

      await request(app.getHttpServer())
        .get('/rbac-test/management')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .expect(200)
        .expect({ ok: true, role: Role.ADMIN });

      // Owner passes multi-role endpoint (ADMIN | OWNER) but is denied ADMIN-only
      const ownerLogin = await request(app.getHttpServer())
        .post('/auth/sign-in')
        .send({ username: 'owner', password: 'password123' })
        .expect(200);

      await request(app.getHttpServer())
        .get('/rbac-test/management')
        .set('Authorization', `Bearer ${ownerLogin.body.accessToken}`)
        .expect(200)
        .expect({ ok: true, role: Role.OWNER });

      await request(app.getHttpServer())
        .get('/rbac-test/admin-only')
        .set('Authorization', `Bearer ${ownerLogin.body.accessToken}`)
        .expect(403);

      // Staff can access GET /auth/me but is denied management endpoint
      const staffLogin = await request(app.getHttpServer())
        .post('/auth/sign-in')
        .send({ username: 'staff', password: 'password123' })
        .expect(200);

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${staffLogin.body.accessToken}`)
        .expect(200)
        .expect(seededUsers.staff.user);

      await request(app.getHttpServer())
        .get('/rbac-test/management')
        .set('Authorization', `Bearer ${staffLogin.body.accessToken}`)
        .expect(403);

      // Logout revokes token and clears cookie
      await request(app.getHttpServer())
        .post('/auth/sign-out')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .expect(204);

      // Revoked token can no longer access GET /auth/me
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .expect(401);
    });

    it('verifies admin password on POST /auth/verify-sudo and issues 15-minute sudo token & HttpOnly cookie', async () => {
      const adminLogin = await request(app.getHttpServer())
        .post('/auth/sign-in')
        .send({ username: 'admin', password: 'password123' })
        .expect(200);

      const staffLogin = await request(app.getHttpServer())
        .post('/auth/sign-in')
        .send({ username: 'staff', password: 'password123' })
        .expect(200);

      // Non-admin cannot verify sudo
      await request(app.getHttpServer())
        .post('/auth/verify-sudo')
        .set('Authorization', `Bearer ${staffLogin.body.accessToken}`)
        .send({ password: 'password123' })
        .expect(403);

      // Wrong admin password returns 400 (does not trigger 401 session logout)
      await request(app.getHttpServer())
        .post('/auth/verify-sudo')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ password: 'wrong-password' })
        .expect(400);

      // Valid admin password returns 15-minute sudo token + sets sudo_token cookie
      const sudoRes = await request(app.getHttpServer())
        .post('/auth/verify-sudo')
        .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
        .send({ password: 'password123' })
        .expect(200);

      expect(typeof sudoRes.body.sudoToken).toBe('string');
      expect(sudoRes.body.expiresInSeconds).toBe(900);
      expect(Date.parse(sudoRes.body.expiresAt) - Date.parse(sudoRes.body.verifiedAt)).toBe(
        15 * 60 * 1000,
      );

      const setCookieHeader = sudoRes.headers['set-cookie'];
      const cookies = Array.isArray(setCookieHeader)
        ? setCookieHeader
        : setCookieHeader
          ? [setCookieHeader]
          : [];
      const sudoCookie = cookies.find((c: string) => c.startsWith('sudo_token='));
      expect(sudoCookie).toBeDefined();
      expect(sudoCookie).toContain('HttpOnly');
      expect(sudoCookie).toContain('Max-Age=900');
    });

    it('rejects login and immediately returns 401 for active sessions when user becomes inactive', async () => {
      const staffLogin = await request(app.getHttpServer())
        .post('/auth/sign-in')
        .send({ username: 'staff', password: 'password123' })
        .expect(200);

      // Active token works before deactivation
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${staffLogin.body.accessToken}`)
        .expect(200);

      // Deactivate user account -> immediate 401 on active token and login rejected
      seededUsers.staff.user.isActive = false;
      try {
        await request(app.getHttpServer())
          .get('/auth/me')
          .set('Authorization', `Bearer ${staffLogin.body.accessToken}`)
          .expect(401);

        await request(app.getHttpServer())
          .post('/auth/sign-in')
          .send({ username: 'staff', password: 'password123' })
          .expect(401);
      } finally {
        seededUsers.staff.user.isActive = true;
      }
    });
  });
});



