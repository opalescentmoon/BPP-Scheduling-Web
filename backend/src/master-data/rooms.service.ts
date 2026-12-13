import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateRoomDto,
  ListRoomsQueryDto,
  UpdateRoomDto,
} from './master-data.dto.js';
import {
  isForeignKeyViolation,
  MasterDataRepository,
  type RoomItem,
} from './master-data.repository.js';

export const ROOM_MESSAGES = {
  notFound: 'Ruangan tidak ditemukan',
  duplicateName: 'Nama ruangan sudah digunakan',
  inUse:
    'Ruangan tidak dapat dihapus karena masih terikat pada jadwal atau riwayat pelayanan. Nonaktifkan ruangan sebagai alternatif aman.',
} as const;

@Injectable()
export class RoomsService {
  constructor(private readonly repository: MasterDataRepository) {}

  async list(query: ListRoomsQueryDto): Promise<RoomItem[]> {
    const items = await this.repository.listRooms();
    const search = query.search?.trim().toLowerCase();

    return items.filter((item) => {
      if (query.status !== undefined && item.status !== query.status) {
        return false;
      }
      if (search && !item.namaRuangan.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });
  }

  async findOne(id: number): Promise<RoomItem> {
    const item = await this.repository.findRoomById(id);
    if (!item) {
      throw new NotFoundException(ROOM_MESSAGES.notFound);
    }
    return item;
  }

  async create(dto: CreateRoomDto): Promise<RoomItem> {
    const namaRuangan = dto.namaRuangan.trim();
    const duplicate = await this.repository.findRoomByNameInsensitive(namaRuangan);
    if (duplicate) {
      throw new ConflictException(ROOM_MESSAGES.duplicateName);
    }

    return this.repository.createRoom({
      namaRuangan,
      status: dto.status ?? true,
    });
  }

  async update(id: number, dto: UpdateRoomDto): Promise<RoomItem> {
    const existing = await this.repository.findRoomById(id);
    if (!existing) {
      throw new NotFoundException(ROOM_MESSAGES.notFound);
    }

    const patch: { namaRuangan?: string; status?: boolean } = {};
    if (dto.namaRuangan !== undefined) {
      const namaRuangan = dto.namaRuangan.trim();
      const duplicate = await this.repository.findRoomByNameInsensitive(
        namaRuangan,
        id,
      );
      if (duplicate) {
        throw new ConflictException(ROOM_MESSAGES.duplicateName);
      }
      patch.namaRuangan = namaRuangan;
    }
    if (dto.status !== undefined) {
      patch.status = dto.status;
    }

    if (Object.keys(patch).length === 0) {
      return existing;
    }

    const updated = await this.repository.updateRoom(id, patch);
    if (!updated) {
      throw new NotFoundException(ROOM_MESSAGES.notFound);
    }
    return updated;
  }

  async updateStatus(id: number, status: boolean): Promise<RoomItem> {
    const existing = await this.repository.findRoomById(id);
    if (!existing) {
      throw new NotFoundException(ROOM_MESSAGES.notFound);
    }
    const updated = await this.repository.updateRoom(id, { status });
    if (!updated) {
      throw new NotFoundException(ROOM_MESSAGES.notFound);
    }
    return updated;
  }

  async remove(id: number): Promise<void> {
    const existing = await this.repository.findRoomById(id);
    if (!existing) {
      throw new NotFoundException(ROOM_MESSAGES.notFound);
    }
    const scheduleCount = await this.repository.countRoomSchedules(id);
    if (scheduleCount > 0) {
      throw new ConflictException(ROOM_MESSAGES.inUse);
    }

    try {
      await this.repository.deleteRoom(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(ROOM_MESSAGES.inUse);
      }
      throw error;
    }
  }
}
