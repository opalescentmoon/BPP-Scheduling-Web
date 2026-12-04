import { ConflictException, Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import type { User } from '../users/user.js';
import {
  extractUniqueUserField,
  isUniqueConstraintError,
  type UniqueUserField,
  UsersRepository,
} from '../users/users.repository.js';

const BCRYPT_ROUNDS = 12;

export interface RegisterUserInput {
  username: string;
  nik: string;
  email: string;
  nama: string;
  password: string;
}

const UNIQUE_CONFLICT_MESSAGES: Record<UniqueUserField, string> = {
  username: 'Username sudah digunakan',
  nik: 'NIK sudah terdaftar',
  email: 'Email sudah terdaftar',
};

@Injectable()
export class CredentialsService {
  private dummyHashPromise: Promise<string> | null = null;

  constructor(private readonly usersRepository: UsersRepository) {}

  async register(input: RegisterUserInput): Promise<User> {
    const username = input.username.trim();
    const nik = input.nik.trim();
    const email = input.email.trim().toLowerCase();
    const nama = input.nama.trim();

    const taken = await this.usersRepository.findTakenField({
      username,
      nik,
      email,
    });
    if (taken) {
      throw new ConflictException(UNIQUE_CONFLICT_MESSAGES[taken]);
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    try {
      return await this.usersRepository.create({
        username,
        nik,
        email,
        nama,
        passwordHash,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const conflictField = extractUniqueUserField(error);
        throw new ConflictException(
          conflictField
            ? UNIQUE_CONFLICT_MESSAGES[conflictField]
            : 'Data akun sudah terdaftar',
        );
      }
      throw error;
    }
  }

  async verify(username: string, password: string): Promise<User | null> {
    const found = await this.usersRepository.findCredentials(username);
    // Always run bcrypt.compare against a dummy hash when user is missing
    // so response timing does not leak whether a username exists.
    const targetHash = found?.passwordHash ?? (await this.getDummyHash());
    const valid = await bcrypt.compare(password, targetHash);

    if (!valid || !found) {
      return null;
    }

    if (this.needsRehash(found.passwordHash)) {
      const upgradedHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await this.usersRepository.updatePasswordHash(
        String(found.user.id),
        upgradedHash,
      );
    }

    return found.user;
  }

  private getDummyHash(): Promise<string> {
    this.dummyHashPromise ??= bcrypt.hash(
      // ini bisa diganti jadi apa bebas
      'dummy-password-for-timing-protection',
      BCRYPT_ROUNDS,
    );
    return this.dummyHashPromise;
  }

  private needsRehash(hash: string): boolean {
    try {
      return bcrypt.getRounds(hash) < BCRYPT_ROUNDS;
    } catch {
      return false;
    }
  }
}
