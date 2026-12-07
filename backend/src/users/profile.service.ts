import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import type { User } from './user.js';
import {
  extractUniqueUserField,
  isUniqueConstraintError,
  UsersRepository,
} from './users.repository.js';

const BCRYPT_ROUNDS = 12;
const WRONG_PASSWORD_MESSAGE = 'Password saat ini salah';

@Injectable()
export class ProfileService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async updateProfile(
    user: User,
    input: { nama: string; username: string },
  ): Promise<User> {
    const username = input.username.trim();
    const nama = input.nama.trim();

    if (await this.usersRepository.isUsernameTaken(username, user.id)) {
      throw new ConflictException('Username sudah digunakan');
    }

    try {
      const updated = await this.usersRepository.updateProfile(user.id, {
        nama,
        username,
      });
      if (!updated) {
        throw new NotFoundException('Akun tidak ditemukan');
      }
      return updated;
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  async changeEmail(
    user: User,
    input: { email: string; currentPassword: string },
  ): Promise<User> {
    await this.assertCurrentPassword(user.id, input.currentPassword);
    const email = input.email.trim().toLowerCase();

    if (await this.usersRepository.isEmailTaken(email, user.id)) {
      throw new ConflictException('Email sudah terdaftar');
    }

    try {
      const updated = await this.usersRepository.updateEmail(user.id, email);
      if (!updated) {
        throw new NotFoundException('Akun tidak ditemukan');
      }
      return updated;
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  async changePassword(
    user: User,
    input: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    await this.assertCurrentPassword(user.id, input.currentPassword);
    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException(
        'Password baru tidak boleh sama dengan password saat ini',
      );
    }
    const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await this.usersRepository.updatePasswordHash(String(user.id), passwordHash);
  }

  private async assertCurrentPassword(
    userId: number,
    currentPassword: string,
  ): Promise<void> {
    const hash = await this.usersRepository.findPasswordHash(userId);
    const valid = hash ? await bcrypt.compare(currentPassword, hash) : false;
    if (!valid) {
      throw new BadRequestException(WRONG_PASSWORD_MESSAGE);
    }
  }

  private rethrowUniqueConflict(error: unknown): void {
    if (!isUniqueConstraintError(error)) {
      return;
    }
    const field = extractUniqueUserField(error);
    if (field === 'username') {
      throw new ConflictException('Username sudah digunakan');
    }
    if (field === 'email') {
      throw new ConflictException('Email sudah terdaftar');
    }
    throw new ConflictException('Data akun sudah terdaftar');
  }
}
