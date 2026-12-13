import {
  type CanActivate,
  ConflictException,
  type ExecutionContext,
  type INestApplication,
  NotFoundException,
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
import { ClientsController } from './clients.controller.js';
import { CLIENT_MESSAGES, ClientsService } from './clients.service.js';
import type {
  ClientItem,
  MasterDataRepository,
  RoomItem,
  ServiceItem,
} from './master-data.repository.js';
import { RoomsController } from './rooms.controller.js';
import { ROOM_MESSAGES, RoomsService } from './rooms.service.js';
import { ServicesController } from './services.controller.js';
import { SERVICE_MESSAGES, ServicesService } from './services.service.js';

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
        profession:
          role === Role.STAFF
            ? { id: 7, jenisProfesi: 'PSIKOLOG', bidangKeahlian: null }
            : null,
      };
    }
    return true;
  }
}

function createFakeRepo() {
  let nextId = 10;
  const rooms = new Map<number, RoomItem>([
    [1, { id: 1, namaRuangan: 'Ruang Melati', status: true, scheduleCount: 2 }],
    [2, { id: 2, namaRuangan: 'Ruang Anggrek', status: false, scheduleCount: 0 }],
  ]);
  const clients = new Map<number, ClientItem>([
    [1, { id: 1, kodeKlien: '#1', nama: 'Andi', scheduleCount: 1 }],
    [2, { id: 2, kodeKlien: '#2', nama: 'Budi', scheduleCount: 0 }],
  ]);
  const services = new Map<number, ServiceItem>([
    [1, { id: 1, namaLayanan: 'Konsultasi', deskripsi: 'Sesi awal', scheduleCount: 3 }],
    [2, { id: 2, namaLayanan: 'Terapi Perilaku', deskripsi: 'Anak', scheduleCount: 0 }],
  ]);

  const repo: MasterDataRepository = {
    listRooms: vi.fn(async () => [...rooms.values()]),
    findRoomById: vi.fn(async (id: number) => rooms.get(id) ?? null),
    findRoomByNameInsensitive: vi.fn(async (name: string, excludeId?: number) => {
      const target = name.trim().toLowerCase();
      for (const r of rooms.values()) {
        if (r.namaRuangan.toLowerCase() === target && r.id !== excludeId) {
          return { id: r.id, namaRuangan: r.namaRuangan };
        }
      }
      return null;
    }),
    createRoom: vi.fn(async (data) => {
      const item: RoomItem = {
        id: nextId++,
        namaRuangan: data.namaRuangan,
        status: data.status,
        scheduleCount: 0,
      };
      rooms.set(item.id, item);
      return item;
    }),
    updateRoom: vi.fn(async (id, data) => {
      const existing = rooms.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...data };
      rooms.set(id, updated);
      return updated;
    }),
    countRoomSchedules: vi.fn(async (id: number) => rooms.get(id)?.scheduleCount ?? 0),
    deleteRoom: vi.fn(async (id: number) => {
      rooms.delete(id);
    }),

    listClients: vi.fn(async () => [...clients.values()]),
    findClientById: vi.fn(async (id: number) => clients.get(id) ?? null),
    createClient: vi.fn(async (data) => {
      const id = nextId++;
      const item: ClientItem = {
        id,
        kodeKlien: `#${id}`,
        nama: data.nama,
        scheduleCount: 0,
      };
      clients.set(id, item);
      return item;
    }),
    updateClient: vi.fn(async (id, data) => {
      const existing = clients.get(id);
      if (!existing) return null;
      const updated = { ...existing, nama: data.nama };
      clients.set(id, updated);
      return updated;
    }),
    countClientSchedules: vi.fn(async (id: number) => clients.get(id)?.scheduleCount ?? 0),
    deleteClient: vi.fn(async (id: number) => {
      clients.delete(id);
    }),

    listServices: vi.fn(async () => [...services.values()]),
    findServiceById: vi.fn(async (id: number) => services.get(id) ?? null),
    findServiceByNameInsensitive: vi.fn(async (name: string, excludeId?: number) => {
      const target = name.trim().toLowerCase();
      for (const s of services.values()) {
        if (s.namaLayanan.toLowerCase() === target && s.id !== excludeId) {
          return { id: s.id, namaLayanan: s.namaLayanan };
        }
      }
      return null;
    }),
    createService: vi.fn(async (data) => {
      const item: ServiceItem = {
        id: nextId++,
        namaLayanan: data.namaLayanan,
        deskripsi: data.deskripsi,
        scheduleCount: 0,
      };
      services.set(item.id, item);
      return item;
    }),
    updateService: vi.fn(async (id, data) => {
      const existing = services.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...data };
      services.set(id, updated);
      return updated;
    }),
    countServiceSchedules: vi.fn(async (id: number) => services.get(id)?.scheduleCount ?? 0),
    deleteService: vi.fn(async (id: number) => {
      services.delete(id);
    }),
  };

  return repo;
}

describe('MasterData Services', () => {
  it('RoomsService enforces unique names, updates status, and blocks deleting rooms in use', async () => {
    const repo = createFakeRepo();
    const service = new RoomsService(repo);

    await expect(service.create({ namaRuangan: 'ruang melati' })).rejects.toThrow(
      new ConflictException(ROOM_MESSAGES.duplicateName),
    );

    const created = await service.create({ namaRuangan: 'Ruang Kenanga' });
    expect(created.status).toBe(true);

    await expect(service.remove(1)).rejects.toThrow(
      new ConflictException(ROOM_MESSAGES.inUse),
    );

    const deactivated = await service.updateStatus(1, false);
    expect(deactivated.status).toBe(false);

    await expect(service.remove(2)).resolves.toBeUndefined();
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('ClientsService allows duplicate client names and blocks deleting clients with schedules', async () => {
    const repo = createFakeRepo();
    const service = new ClientsService(repo);

    // Duplicate name is allowed because Clients.nama is not unique.
    const dup = await service.create({ nama: 'Andi' });
    expect(dup.nama).toBe('Andi');
    expect(dup.kodeKlien).toBe(`#${dup.id}`);

    const updated = await service.update(2, { nama: 'Andi' });
    expect(updated.nama).toBe('Andi');

    await expect(service.remove(1)).rejects.toThrow(
      new ConflictException(CLIENT_MESSAGES.inUse),
    );
    await expect(service.remove(2)).resolves.toBeUndefined();
  });

  it('ServicesService enforces unique names and blocks deleting services with schedules', async () => {
    const repo = createFakeRepo();
    const service = new ServicesService(repo);

    await expect(service.create({ namaLayanan: 'KONSULTASI' })).rejects.toThrow(
      new ConflictException(SERVICE_MESSAGES.duplicateName),
    );

    const created = await service.create({
      namaLayanan: 'Asesmen IQ',
      deskripsi: 'Tes kecerdasan',
    });
    expect(created.namaLayanan).toBe('Asesmen IQ');

    await expect(service.remove(1)).rejects.toThrow(
      new ConflictException(SERVICE_MESSAGES.inUse),
    );
    await expect(service.remove(2)).resolves.toBeUndefined();
  });
});

describe('MasterData Controllers (HTTP RBAC)', () => {
  let app: INestApplication<App>;
  let repo: MasterDataRepository;

  beforeAll(async () => {
    repo = createFakeRepo();
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomsController, ClientsController, ServicesController],
      providers: [
        { provide: RoomsService, useValue: new RoomsService(repo) },
        { provide: ClientsService, useValue: new ClientsService(repo) },
        { provide: ServicesService, useValue: new ServicesService(repo) },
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
    'forbids %s from accessing all master data endpoints with 403',
    async (role) => {
      await http().get('/admin/rooms').set('x-test-role', role).expect(403);
      await http()
        .post('/admin/rooms')
        .set('x-test-role', role)
        .send({ namaRuangan: 'Ruang Baru' })
        .expect(403);
      await http().get('/admin/clients').set('x-test-role', role).expect(403);
      await http()
        .post('/admin/clients')
        .set('x-test-role', role)
        .send({ nama: 'Klien Baru' })
        .expect(403);
      await http().get('/admin/services').set('x-test-role', role).expect(403);
      await http()
        .delete('/admin/services/2')
        .set('x-test-role', role)
        .expect(403);
    },
  );

  it('allows ADMIN full CRUD on rooms, clients, and services', async () => {
    const roomsRes = await http()
      .get('/admin/rooms?status=true')
      .set('x-test-role', Role.ADMIN)
      .expect(200);
    expect(roomsRes.body).toHaveLength(1);

    const newClient = await http()
      .post('/admin/clients')
      .set('x-test-role', Role.ADMIN)
      .send({ nama: '  Andi  ' })
      .expect(201);
    expect(newClient.body.nama).toBe('Andi');

    await http()
      .delete(`/admin/clients/${newClient.body.id}`)
      .set('x-test-role', Role.ADMIN)
      .expect(204);
  });
});
