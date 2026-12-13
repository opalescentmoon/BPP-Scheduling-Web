import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateClientDto,
  ListClientsQueryDto,
  UpdateClientDto,
} from './master-data.dto.js';
import {
  type ClientItem,
  isForeignKeyViolation,
  MasterDataRepository,
} from './master-data.repository.js';

export const CLIENT_MESSAGES = {
  notFound: 'Data klien tidak ditemukan',
  inUse:
    'Data klien tidak dapat dihapus karena masih memiliki jadwal atau riwayat pelayanan.',
} as const;

@Injectable()
export class ClientsService {
  constructor(private readonly repository: MasterDataRepository) {}

  async list(query: ListClientsQueryDto): Promise<ClientItem[]> {
    const items = await this.repository.listClients();
    const search = query.search?.trim().toLowerCase();

    if (!search) {
      return items;
    }

    return items.filter(
      (item) =>
        item.nama.toLowerCase().includes(search) ||
        item.kodeKlien.toLowerCase().includes(search),
    );
  }

  async findOne(id: number): Promise<ClientItem> {
    const item = await this.repository.findClientById(id);
    if (!item) {
      throw new NotFoundException(CLIENT_MESSAGES.notFound);
    }
    return item;
  }

  async create(dto: CreateClientDto): Promise<ClientItem> {
    return this.repository.createClient({
      nama: dto.nama.trim(),
    });
  }

  async update(id: number, dto: UpdateClientDto): Promise<ClientItem> {
    const existing = await this.repository.findClientById(id);
    if (!existing) {
      throw new NotFoundException(CLIENT_MESSAGES.notFound);
    }

    const updated = await this.repository.updateClient(id, {
      nama: dto.nama.trim(),
    });
    if (!updated) {
      throw new NotFoundException(CLIENT_MESSAGES.notFound);
    }
    return updated;
  }

  async remove(id: number): Promise<void> {
    const existing = await this.repository.findClientById(id);
    if (!existing) {
      throw new NotFoundException(CLIENT_MESSAGES.notFound);
    }
    const scheduleCount = await this.repository.countClientSchedules(id);
    if (scheduleCount > 0) {
      throw new ConflictException(CLIENT_MESSAGES.inUse);
    }

    try {
      await this.repository.deleteClient(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(CLIENT_MESSAGES.inUse);
      }
      throw error;
    }
  }
}
