import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateServiceDto,
  ListServicesQueryDto,
  UpdateServiceDto,
} from './master-data.dto.js';
import {
  isForeignKeyViolation,
  MasterDataRepository,
  type ServiceItem,
} from './master-data.repository.js';

export const SERVICE_MESSAGES = {
  notFound: 'Jenis layanan tidak ditemukan',
  duplicateName: 'Nama jenis layanan sudah digunakan',
  inUse:
    'Jenis layanan tidak dapat dihapus karena masih terikat pada jadwal atau riwayat pelayanan.',
} as const;

@Injectable()
export class ServicesService {
  constructor(private readonly repository: MasterDataRepository) {}

  async list(query: ListServicesQueryDto): Promise<ServiceItem[]> {
    const items = await this.repository.listServices();
    const search = query.search?.trim().toLowerCase();

    if (!search) {
      return items;
    }

    return items.filter(
      (item) =>
        item.namaLayanan.toLowerCase().includes(search) ||
        item.deskripsi.toLowerCase().includes(search),
    );
  }

  async findOne(id: number): Promise<ServiceItem> {
    const item = await this.repository.findServiceById(id);
    if (!item) {
      throw new NotFoundException(SERVICE_MESSAGES.notFound);
    }
    return item;
  }

  async create(dto: CreateServiceDto): Promise<ServiceItem> {
    const namaLayanan = dto.namaLayanan.trim();
    const duplicate = await this.repository.findServiceByNameInsensitive(namaLayanan);
    if (duplicate) {
      throw new ConflictException(SERVICE_MESSAGES.duplicateName);
    }

    return this.repository.createService({
      namaLayanan,
      deskripsi: dto.deskripsi?.trim() ?? '',
    });
  }

  async update(id: number, dto: UpdateServiceDto): Promise<ServiceItem> {
    const existing = await this.repository.findServiceById(id);
    if (!existing) {
      throw new NotFoundException(SERVICE_MESSAGES.notFound);
    }

    const patch: { namaLayanan?: string; deskripsi?: string } = {};
    if (dto.namaLayanan !== undefined) {
      const namaLayanan = dto.namaLayanan.trim();
      const duplicate = await this.repository.findServiceByNameInsensitive(
        namaLayanan,
        id,
      );
      if (duplicate) {
        throw new ConflictException(SERVICE_MESSAGES.duplicateName);
      }
      patch.namaLayanan = namaLayanan;
    }
    if (dto.deskripsi !== undefined) {
      patch.deskripsi = dto.deskripsi.trim();
    }

    if (Object.keys(patch).length === 0) {
      return existing;
    }

    const updated = await this.repository.updateService(id, patch);
    if (!updated) {
      throw new NotFoundException(SERVICE_MESSAGES.notFound);
    }
    return updated;
  }

  async remove(id: number): Promise<void> {
    const existing = await this.repository.findServiceById(id);
    if (!existing) {
      throw new NotFoundException(SERVICE_MESSAGES.notFound);
    }
    const scheduleCount = await this.repository.countServiceSchedules(id);
    if (scheduleCount > 0) {
      throw new ConflictException(SERVICE_MESSAGES.inUse);
    }

    try {
      await this.repository.deleteService(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(SERVICE_MESSAGES.inUse);
      }
      throw error;
    }
  }
}
