import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role, type User } from '../users/user.js';
import { LookupsController } from './lookups.controller.js';
import { LookupsRepository } from './lookups.repository.js';
import { SchedulesController } from './schedules.controller.js';
import { SchedulesService } from './schedules.service.js';

/** Stands in for JwtAuthGuard: the `x-test-role` header picks the signed-in user. */
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const role = req.headers['x-test-role'] as User['role'] | undefined;
    if (role) {
      req.user = {
        id: 1,
        username: role.toLowerCase(),
        nik: '3201012345678901',
        email: `${role.toLowerCase()}@bpp.test`,
        nama: role,
        role,
        isActive: true,
        profession: role === Role.STAFF ? { id: 7, jenisProfesi: 'PSIKOLOG', bidangKeahlian: null } : null,
      };
    }
    return true;
  }
}

const validBody = {
  clientName: '  Faris  ',
  professionId: 1,
  roomId: 1,
  serviceId: 1,
  tanggal: '2099-01-11',
  waktuMulai: '09:00',
  waktuSelesai: '10:00',
};

describe('SchedulesController (HTTP, RBAC & validation)', () => {
  let app: INestApplication<App>;
  const service = {
    list: vi.fn(async () => []),
    listHistory: vi.fn(async () => ({
      items: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    })),
    findOne: vi.fn(async (_user: User, id: number) => ({ id })),
    create: vi.fn(async () => ({ id: 1 })),
    update: vi.fn(async (id: number) => ({ id })),
    updateStatus: vi.fn(async (id: number) => ({ id })),
    remove: vi.fn(async () => undefined),
  };
  const lookups = {
    rooms: vi.fn(async () => []),
    services: vi.fn(async () => []),
    professions: vi.fn(async () => []),
    clients: vi.fn(async () => []),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SchedulesController, LookupsController],
      providers: [
        { provide: SchedulesService, useValue: service },
        { provide: LookupsRepository, useValue: lookups },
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

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const http = () => request(app.getHttpServer());

  it.each([Role.ADMIN, Role.OWNER, Role.STAFF])('lets %s read schedules and lookups', async (role) => {
    await http().get('/schedules?from=2027-01-01&to=2027-01-31&status=SCHEDULED').set('x-test-role', role).expect(200);
    expect(service.list).toHaveBeenCalledWith(
      expect.objectContaining({ role }),
      { from: '2027-01-01', to: '2027-01-31', status: 'SCHEDULED' },
    );
    await http().get('/schedules/5').set('x-test-role', role).expect(200);
    await http().get('/rooms').set('x-test-role', role).expect(200);
    await http().get('/services').set('x-test-role', role).expect(200);
    await http().get('/professions').set('x-test-role', role).expect(200);
  });

  it('rejects invalid status query param on GET /schedules with 400', async () => {
    await http().get('/schedules?status=INVALID').set('x-test-role', Role.ADMIN).expect(400);
    expect(service.list).not.toHaveBeenCalled();
  });

  it.each([Role.OWNER, Role.STAFF])('forbids %s from creating, editing and deleting', async (role) => {
    await http().post('/schedules').set('x-test-role', role).send(validBody).expect(403);
    await http().patch('/schedules/1').set('x-test-role', role).send({ roomId: 2 }).expect(403);
    await http().patch('/schedules/1/status').set('x-test-role', role).send({ status: 'COMPLETED' }).expect(403);
    await http().delete('/schedules/1').set('x-test-role', role).expect(403);
    await http().get('/clients').set('x-test-role', role).expect(403);
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.updateStatus).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  });

  it('lets ADMIN create, edit, change status and delete', async () => {
    await http().post('/schedules').set('x-test-role', Role.ADMIN).send(validBody).expect(201);
    expect(service.create).toHaveBeenCalledWith(
      { ...validBody, clientName: 'Faris' },
      expect.objectContaining({ role: Role.ADMIN }),
    );

    await http().patch('/schedules/3').set('x-test-role', Role.ADMIN).send({ roomId: 2 }).expect(200);
    expect(service.update).toHaveBeenCalledWith(3, { roomId: 2 }, expect.objectContaining({ role: Role.ADMIN }));

    await http().patch('/schedules/3/status').set('x-test-role', Role.ADMIN).send({ status: 'COMPLETED' }).expect(200);
    expect(service.updateStatus).toHaveBeenCalledWith(
      3,
      'COMPLETED',
      expect.objectContaining({ role: Role.ADMIN }),
    );

    await http().delete('/schedules/3').set('x-test-role', Role.ADMIN).expect(204);
    expect(service.remove).toHaveBeenCalledWith(3, expect.objectContaining({ role: Role.ADMIN }));

    await http().get('/clients').set('x-test-role', Role.ADMIN).expect(200);
  });

  it('validates status payload on PATCH /schedules/:id/status', async () => {
    await http().patch('/schedules/3/status').set('x-test-role', Role.ADMIN).send({ status: true }).expect(400);
    await http().patch('/schedules/3/status').set('x-test-role', Role.ADMIN).send({ status: 'INVALID' }).expect(400);
    expect(service.updateStatus).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated mutations', async () => {
    await http().post('/schedules').send(validBody).expect(401);
  });

  it('validates the body before reaching the service', async () => {
    const admin = (body: object) =>
      http().post('/schedules').set('x-test-role', Role.ADMIN).send(body);

    await admin({ ...validBody, tanggal: '11-01-2099' }).expect(400);
    await admin({ ...validBody, waktuMulai: '9:00' }).expect(400);
    await admin({ ...validBody, waktuSelesai: '24:00' }).expect(400);
    await admin({ ...validBody, clientName: '   ' }).expect(400);
    await admin({ ...validBody, professionId: 'x' }).expect(400);
    expect(service.create).not.toHaveBeenCalled();
  });

  describe('GET /schedules/history', () => {
    it.each([Role.ADMIN, Role.OWNER, Role.STAFF])(
      'lets %s query history with validated params',
      async (role) => {
        await http()
          .get('/schedules/history?staffId=2&from=2027-01-01&to=2027-01-31&status=COMPLETED&page=2&limit=15')
          .set('x-test-role', role)
          .expect(200);

        expect(service.listHistory).toHaveBeenCalledWith(
          expect.objectContaining({ role }),
          {
            staffId: 2,
            from: '2027-01-01',
            to: '2027-01-31',
            status: 'COMPLETED',
            page: 2,
            limit: 15,
          },
        );
        expect(service.findOne).not.toHaveBeenCalled();
      },
    );

    it('rejects unauthenticated requests with 401', async () => {
      await http().get('/schedules/history').expect(401);
      expect(service.listHistory).not.toHaveBeenCalled();
    });

    it('validates history query params before reaching the service', async () => {
      await http().get('/schedules/history?status=INVALID').set('x-test-role', Role.ADMIN).expect(400);
      await http().get('/schedules/history?from=01-01-2027').set('x-test-role', Role.ADMIN).expect(400);
      await http().get('/schedules/history?staffId=abc').set('x-test-role', Role.ADMIN).expect(400);
      await http().get('/schedules/history?page=0').set('x-test-role', Role.ADMIN).expect(400);
      await http().get('/schedules/history?limit=100').set('x-test-role', Role.ADMIN).expect(400);
      expect(service.listHistory).not.toHaveBeenCalled();
    });
  });
});
