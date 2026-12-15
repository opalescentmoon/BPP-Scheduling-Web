import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Role, type User } from '../users/user.js';
import type { AvailabilitiesRepository, AvailabilityTx, AvailabilityView } from './availabilities.repository.js';
import { AvailabilitiesService, AVAILABILITY_MESSAGES } from './availabilities.service.js';

class FakeRepo {
  rows: AvailabilityView[] = [];
  private nextId = 1;

  listByProfession = async (professionId: number) =>
    this.rows.filter((r) => r.professionId === professionId);
  findById = async (id: number) => this.rows.find((r) => r.id === id) ?? null;
  listAll = async () => this.rows;

  async transaction<T>(fn: (tx: AvailabilityTx) => Promise<T>): Promise<T> {
    return fn({
      lockProfession: async () => true,
      findById: this.findById,
      listByProfession: this.listByProfession,
      insert: async (professionId, data) => {
        const id = this.nextId++;
        const hhmm = (d: Date) =>
          new Date(d.getTime() + 7 * 3600_000).toISOString().slice(11, 16);
        this.rows.push({
          id,
          professionId,
          tanggal: data.tanggal,
          tanggalMulai: data.tanggal,
          tanggalSelesai: data.tanggalSelesai,
          waktuMulai: hhmm(data.waktuMulai),
          waktuSelesai: hhmm(data.waktuSelesai),
          status: data.status,
          keterangan: data.keterangan,
        });
        return id;
      },
      update: async (id, data) => {
        const idx = this.rows.findIndex((r) => r.id === id);
        if (idx === -1) return;
        const curr = this.rows[idx];
        const hhmm = (d: Date) =>
          new Date(d.getTime() + 7 * 3600_000).toISOString().slice(11, 16);
        this.rows[idx] = {
          ...curr,
          ...(data.tanggal !== undefined && {
            tanggal: data.tanggal,
            tanggalMulai: data.tanggal,
          }),
          ...(data.tanggalSelesai !== undefined && { tanggalSelesai: data.tanggalSelesai }),
          ...(data.waktuMulai !== undefined && { waktuMulai: hhmm(data.waktuMulai) }),
          ...(data.waktuSelesai !== undefined && { waktuSelesai: hhmm(data.waktuSelesai) }),
          ...(data.status !== undefined && { status: data.status }),
          ...(data.keterangan !== undefined && { keterangan: data.keterangan }),
        };
      },
      delete: async (id) => {
        this.rows = this.rows.filter((r) => r.id !== id);
      },
    });
  }
}

const staff = (professionId: number): User => ({
  id: professionId + 100,
  username: `staff${professionId}`,
  nik: '3201012345678901',
  email: 's@bpp.test',
  nama: 'Staff',
  role: Role.STAFF,
  isActive: true,
  profession: { id: professionId, jenisProfesi: 'PSIKOLOG', bidangKeahlian: null },
});

const dto = (over = {}) => ({
  tanggalMulai: '2027-01-11',
  tanggalSelesai: '2027-01-13',
  waktuMulai: '09:00',
  waktuSelesai: '12:00',
  ...over,
});

describe('AvailabilitiesService', () => {
  let repo: FakeRepo;
  let service: AvailabilitiesService;

  beforeEach(() => {
    repo = new FakeRepo();
    service = new AvailabilitiesService(repo as unknown as AvailabilitiesRepository);
  });

  it('creates availability for the caller, ignoring any other owner', async () => {
    const created = await service.create(staff(1), dto());
    expect(created).toMatchObject({ professionId: 1, status: true, waktuMulai: '09:00' });
  });

  it('rejects overlapping dates and hours for the same staff with 409', async () => {
    await service.create(staff(1), dto());
    await expect(
      service.create(staff(1), dto({ tanggalMulai: '2027-01-13', tanggalSelesai: '2027-01-14', waktuMulai: '11:00', waktuSelesai: '13:00' })),
    ).rejects.toThrow(new ConflictException(AVAILABILITY_MESSAGES.overlap));
  });

  it('allows touching hours, disjoint dates, or a different staff', async () => {
    await service.create(staff(1), dto());
    await service.create(staff(1), dto({ waktuMulai: '12:00', waktuSelesai: '14:00' }));
    await service.create(staff(1), dto({ tanggalMulai: '2027-01-14', tanggalSelesai: '2027-01-14' }));
    await service.create(staff(2), dto());
    expect(repo.rows).toHaveLength(4);
  });

  it('forbids changing or deleting another staff’s availability (403)', async () => {
    const mine = await service.create(staff(1), dto());
    await expect(service.update(staff(2), mine.id, { status: false })).rejects.toThrow(ForbiddenException);
    await expect(service.remove(staff(2), mine.id)).rejects.toThrow(ForbiddenException);
    expect(repo.rows).toHaveLength(1);
    await service.remove(staff(1), mine.id);
    expect(repo.rows).toHaveLength(0);
  });

  it('only lists the caller’s own entries', async () => {
    await service.create(staff(1), dto());
    await service.create(staff(2), dto());
    expect(await service.listMine(staff(2))).toHaveLength(1);
  });

  it('rejects an invalid time range', async () => {
    await expect(service.create(staff(1), dto({ waktuSelesai: '09:00' }))).rejects.toThrow();
  });

  it('updates own availability without clashing with itself, and rejects overlap with another entry', async () => {
    const first = await service.create(staff(1), dto());
    await service.create(
      staff(1),
      dto({ tanggalMulai: '2027-01-15', tanggalSelesai: '2027-01-16', waktuMulai: '10:00', waktuSelesai: '14:00' }),
    );

    const updated = await service.update(staff(1), first.id, {
      tanggalMulai: '2027-01-11',
      tanggalSelesai: '2027-01-14',
      waktuMulai: '09:30',
      waktuSelesai: '11:30',
      status: false,
      keterangan: 'Rapat pagi',
    });
    expect(updated).toMatchObject({
      id: first.id,
      tanggalMulai: '2027-01-11',
      tanggalSelesai: '2027-01-14',
      waktuMulai: '09:30',
      waktuSelesai: '11:30',
      status: false,
      keterangan: 'Rapat pagi',
    });

    await expect(
      service.update(staff(1), first.id, {
        tanggalMulai: '2027-01-15',
        tanggalSelesai: '2027-01-15',
        waktuMulai: '11:00',
        waktuSelesai: '12:00',
      }),
    ).rejects.toThrow(new ConflictException(AVAILABILITY_MESSAGES.overlap));
  });

  it('filters listAll by staff, role, date range, and name search', async () => {
    repo.rows = [
      {
        id: 1,
        professionId: 1,
        tanggal: '2027-01-10',
        tanggalMulai: '2027-01-10',
        tanggalSelesai: '2027-01-12',
        waktuMulai: '09:00',
        waktuSelesai: '12:00',
        status: true,
        keterangan: '',
        profession: {
          id: 1,
          userId: 101,
          nama: 'dr. Sari Psikolog',
          jenisProfesi: 'PSIKOLOG',
          bidangKeahlian: 'PSIKOLOG_PENDIDIKAN',
        },
      },
      {
        id: 2,
        professionId: 2,
        tanggal: '2027-01-15',
        tanggalMulai: '2027-01-15',
        tanggalSelesai: '2027-01-18',
        waktuMulai: '13:00',
        waktuSelesai: '16:00',
        status: false,
        keterangan: 'Cuti',
        profession: {
          id: 2,
          userId: 102,
          nama: 'Budi Terapis',
          jenisProfesi: 'TERAPIS',
          bidangKeahlian: 'TERAPIS_PERILAKU',
        },
      },
    ];

    expect(await service.listAll({ from: '2027-01-12', to: '2027-01-14' })).toHaveLength(1);
    expect(await service.listAll({ from: '2027-01-13' })).toMatchObject([{ id: 2 }]);
    expect(await service.listAll({ to: '2027-01-11' })).toMatchObject([{ id: 1 }]);
    expect(await service.listAll({ professionId: 2 })).toMatchObject([{ id: 2 }]);
    expect(await service.listAll({ jenisProfesi: 'PSIKOLOG' })).toMatchObject([{ id: 1 }]);
    expect(await service.listAll({ search: 'budi' })).toMatchObject([{ id: 2 }]);

    await expect(
      service.listAll({ from: '2027-01-20', to: '2027-01-10' }),
    ).rejects.toThrow(new BadRequestException(AVAILABILITY_MESSAGES.invalidDateRange));
    await expect(service.listAll({ from: '2027-02-30' })).rejects.toThrow(
      new BadRequestException(AVAILABILITY_MESSAGES.invalidDate),
    );
  });

  describe('operational day and hours validation (Senin–Sabtu, 09:00–16:00 WIB)', () => {
    const operationalError = new BadRequestException(
      AVAILABILITY_MESSAGES.outsideOperationalSchedule,
    );

    it('rejects creating availability on Sunday (2027-01-10) at 10:00-14:00 WIB', async () => {
      await expect(
        service.create(
          staff(1),
          dto({
            tanggalMulai: '2027-01-10',
            tanggalSelesai: '2027-01-10',
            waktuMulai: '10:00',
            waktuSelesai: '14:00',
          }),
        ),
      ).rejects.toThrow(operationalError);
      expect(repo.rows).toHaveLength(0);
    });

    it('rejects creating availability whose date range spans a Sunday (Sat–Mon)', async () => {
      await expect(
        service.create(
          staff(1),
          dto({
            tanggalMulai: '2027-01-09',
            tanggalSelesai: '2027-01-11',
            waktuMulai: '09:00',
            waktuSelesai: '16:00',
          }),
        ),
      ).rejects.toThrow(operationalError);
      expect(repo.rows).toHaveLength(0);
    });

    it('rejects creating availability starting before 09:00 WIB (08:00-12:00)', async () => {
      await expect(
        service.create(
          staff(1),
          dto({
            tanggalMulai: '2027-01-11',
            tanggalSelesai: '2027-01-11',
            waktuMulai: '08:00',
            waktuSelesai: '12:00',
          }),
        ),
      ).rejects.toThrow(operationalError);
      expect(repo.rows).toHaveLength(0);
    });

    it('rejects creating availability ending after 16:00 WIB (13:00-17:00)', async () => {
      await expect(
        service.create(
          staff(1),
          dto({
            tanggalMulai: '2027-01-11',
            tanggalSelesai: '2027-01-11',
            waktuMulai: '13:00',
            waktuSelesai: '17:00',
          }),
        ),
      ).rejects.toThrow(operationalError);
      expect(repo.rows).toHaveLength(0);
    });

    it('allows creating and updating availability on Monday–Saturday at exact 09:00-16:00 WIB', async () => {
      const created = await service.create(
        staff(1),
        dto({
          tanggalMulai: '2027-01-11',
          tanggalSelesai: '2027-01-16',
          waktuMulai: '09:00',
          waktuSelesai: '16:00',
        }),
      );
      expect(created).toMatchObject({
        tanggalMulai: '2027-01-11',
        tanggalSelesai: '2027-01-16',
        waktuMulai: '09:00',
        waktuSelesai: '16:00',
      });

      const updated = await service.update(staff(1), created.id, {
        tanggalMulai: '2027-01-16',
        tanggalSelesai: '2027-01-16',
        waktuMulai: '09:00',
        waktuSelesai: '16:00',
      });
      expect(updated).toMatchObject({
        id: created.id,
        tanggalMulai: '2027-01-16',
        tanggalSelesai: '2027-01-16',
        waktuMulai: '09:00',
        waktuSelesai: '16:00',
      });
    });

    it('rejects updating availability to Sunday, before 09:00 WIB, or after 16:00 WIB', async () => {
      const created = await service.create(
        staff(1),
        dto({
          tanggalMulai: '2027-01-12',
          tanggalSelesai: '2027-01-12',
          waktuMulai: '09:00',
          waktuSelesai: '15:00',
        }),
      );

      await expect(
        service.update(staff(1), created.id, {
          tanggalMulai: '2027-01-10',
          tanggalSelesai: '2027-01-10',
          waktuMulai: '10:00',
          waktuSelesai: '14:00',
        }),
      ).rejects.toThrow(operationalError);

      await expect(
        service.update(staff(1), created.id, {
          tanggalMulai: '2027-01-12',
          tanggalSelesai: '2027-01-17',
        }),
      ).rejects.toThrow(operationalError);

      await expect(
        service.update(staff(1), created.id, {
          waktuMulai: '08:00',
          waktuSelesai: '12:00',
        }),
      ).rejects.toThrow(operationalError);

      await expect(
        service.update(staff(1), created.id, {
          waktuMulai: '13:00',
          waktuSelesai: '17:00',
        }),
      ).rejects.toThrow(operationalError);

      // Existing record remains unchanged after rejected updates
      expect(await repo.findById(created.id)).toMatchObject({
        tanggalMulai: '2027-01-12',
        tanggalSelesai: '2027-01-12',
        waktuMulai: '09:00',
        waktuSelesai: '15:00',
      });
    });
  });
});
