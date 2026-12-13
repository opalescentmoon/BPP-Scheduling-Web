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
import { AvailabilitiesController } from './availabilities.controller.js';
import { AvailabilitiesService } from './availabilities.service.js';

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

const body = { tanggalMulai: '2027-01-11', tanggalSelesai: '2027-01-12', waktuMulai: '09:00', waktuSelesai: '10:00' };

describe('AvailabilitiesController (RBAC)', () => {
  let app: INestApplication<App>;
  const service = {
    listMine: vi.fn(async () => []),
    listAll: vi.fn(async () => []),
    create: vi.fn(async () => ({ id: 1 })),
    update: vi.fn(async () => ({ id: 1 })),
    remove: vi.fn(async () => undefined),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AvailabilitiesController],
      providers: [
        { provide: AvailabilitiesService, useValue: service },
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

  beforeEach(() => vi.clearAllMocks());

  const http = () => request(app.getHttpServer());

  it.each([Role.OWNER, Role.ADMIN])('forbids %s from creating, editing and deleting', async (role) => {
    await http().post('/availabilities').set('x-test-role', role).send(body).expect(403);
    await http().patch('/availabilities/1').set('x-test-role', role).send({ status: false }).expect(403);
    await http().delete('/availabilities/1').set('x-test-role', role).expect(403);
    expect(service.create).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  });

  it.each([Role.OWNER, Role.ADMIN])('lets %s read all availabilities with filters', async (role) => {
    await http()
      .get('/availabilities/all?professionId=3&jenisProfesi=TERAPIS&from=2027-01-10&to=2027-01-20&search=Budi')
      .set('x-test-role', role)
      .expect(200);
    expect(service.listAll).toHaveBeenCalledWith({
      professionId: 3,
      jenisProfesi: 'TERAPIS',
      from: '2027-01-10',
      to: '2027-01-20',
      search: 'Budi',
    });
    await http().get('/availabilities').set('x-test-role', role).expect(403);
  });

  it('rejects malformed date query params on /availabilities/all with 400', async () => {
    await http()
      .get('/availabilities/all?from=not-a-date')
      .set('x-test-role', Role.ADMIN)
      .expect(400);
    expect(service.listAll).not.toHaveBeenCalled();
  });

  it('forbids STAFF from the all-staff view but lets them manage their own', async () => {
    await http().get('/availabilities/all').set('x-test-role', Role.STAFF).expect(403);
    await http().get('/availabilities').set('x-test-role', Role.STAFF).expect(200);
    await http().post('/availabilities').set('x-test-role', Role.STAFF).send(body).expect(201);
    await http().patch('/availabilities/1').set('x-test-role', Role.STAFF).send({ status: false }).expect(200);
    await http().delete('/availabilities/1').set('x-test-role', Role.STAFF).expect(204);
  });
});
