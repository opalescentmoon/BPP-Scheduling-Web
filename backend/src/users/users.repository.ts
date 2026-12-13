import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';
import type { Keahlian, Profesi, Role, User, UserProfession } from './user.js';

export type UniqueUserField = 'username' | 'nik' | 'email';

export interface CreateUserInput {
  username: string;
  nik: string;
  email: string;
  nama: string;
  passwordHash: string;
  role?: Role;
  profession: {
    jenisProfesi: Profesi;
    bidangKeahlian: Keahlian | null;
  };
}

interface UniqueErrorLike {
  code?: unknown;
  sqlState?: unknown;
  constraint?: unknown;
  column?: unknown;
  detail?: unknown;
  message?: unknown;
  meta?: { target?: unknown };
  cause?: unknown;
}

function unwrapUniqueError(error: unknown): UniqueErrorLike | null {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    const candidate = current as UniqueErrorLike;
    if (
      candidate.code === 'P2002' ||
      candidate.sqlState === '23505' ||
      candidate.code === '23505'
    ) {
      return candidate;
    }
    current = candidate.cause;
  }
  return null;
}

function matchUniqueField(value: string): UniqueUserField | null {
  const normalized = value.toLowerCase();
  if (/(^|[^a-z])nik([^a-z]|$)/.test(normalized)) {
    return 'nik';
  }
  if (/(^|[^a-z])email([^a-z]|$)/.test(normalized)) {
    return 'email';
  }
  if (/(^|[^a-z])username([^a-z]|$)/.test(normalized)) {
    return 'username';
  }
  return null;
}

export function isUniqueConstraintError(error: unknown): boolean {
  return unwrapUniqueError(error) !== null;
}

export function extractUniqueUserField(error: unknown): UniqueUserField | null {
  const err = unwrapUniqueError(error);
  if (!err) {
    return null;
  }

  const candidates: string[] = [];
  if (typeof err.column === 'string') {
    candidates.push(err.column);
  }
  if (typeof err.constraint === 'string') {
    candidates.push(err.constraint);
  }
  if (Array.isArray(err.meta?.target)) {
    for (const item of err.meta.target) {
      if (typeof item === 'string') {
        candidates.push(item);
      }
    }
  } else if (typeof err.meta?.target === 'string') {
    candidates.push(err.meta.target);
  }
  if (typeof err.detail === 'string') {
    candidates.push(err.detail);
  }
  if (typeof err.message === 'string') {
    candidates.push(err.message);
  }

  for (const candidate of candidates) {
    const field = matchUniqueField(candidate);
    if (field) {
      return field;
    }
  }

  return null;
}

interface UserRow {
  id: number;
  username: string;
  nik: string | null;
  email: string;
  nama: string;
  role: string;
  isActive: boolean;
}

interface ProfessionRow {
  id: number;
  jenisProfesi: string;
  bidangKeahlian: string | null;
}

@Injectable()
export class UsersRepository {
  /** Find user (with profession) by id; returns null when there is none. */
  async findById(id: number): Promise<User | null> {
    const userId = Number(id);
    if (!Number.isInteger(userId)) {
      return null;
    }
    const row = await db.orm.public.Users.where({ id: userId }).first();
    if (!row) {
      return null;
    }
    return toUser(row, await this.findProfession(row.id));
  }

  private async findProfession(userId: number): Promise<ProfessionRow | null> {
    const row = await db.orm.public.Professions.where({
      userId: Number(userId),
    }).first();
    return row ?? null;
  }

  // For password sign-in only: user + stored password hash
  async findCredentials(
    username: string,
  ): Promise<{ user: User; passwordHash: string } | null> {
    const row = await db.orm.public.Users.where({
      username: username.trim(),
    }).first();
    if (!row) {
      return null;
    }
    return {
      user: toUser(row, await this.findProfession(row.id)),
      passwordHash: row.password,
    };
  }

  /** Stored password hash for a user id (used to verify the current password). */
  async findPasswordHash(id: number): Promise<string | null> {
    const row = await db.orm.public.Users.where({ id: Number(id) }).first();
    return row ? row.password : null;
  }

  // Tells which unique field (username / nik / email) is already used by an account
  async findTakenField(fields: {
    username: string;
    nik: string;
    email: string;
  }): Promise<UniqueUserField | null> {
    if (
      await db.orm.public.Users.where({
        username: fields.username.trim(),
      }).first()
    ) {
      return 'username';
    }
    if (await db.orm.public.Users.where({ nik: fields.nik.trim() }).first()) {
      return 'nik';
    }
    if (
      await db.orm.public.Users.where({
        email: fields.email.trim().toLowerCase(),
      }).first()
    ) {
      return 'email';
    }
    return null;
  }

  /** True when `username` belongs to a different account than `excludeUserId`. */
  async isUsernameTaken(
    username: string,
    excludeUserId: number,
  ): Promise<boolean> {
    const row = await db.orm.public.Users.where({
      username: username.trim(),
    }).first();
    return Boolean(row && Number(row.id) !== Number(excludeUserId));
  }

  /** True when `email` belongs to a different account than `excludeUserId`. */
  async isEmailTaken(email: string, excludeUserId: number): Promise<boolean> {
    const row = await db.orm.public.Users.where({
      email: email.trim().toLowerCase(),
    }).first();
    return Boolean(row && Number(row.id) !== Number(excludeUserId));
  }

  /** Creates Users + Professions atomically in a single transaction. */
  async create(data: CreateUserInput): Promise<User> {
    const nama = data.nama.trim();
    return db.transaction(async (tx) => {
      const row = await tx.orm.public.Users.create({
        username: data.username.trim(),
        nik: data.nik.trim(),
        email: data.email.trim().toLowerCase(),
        nama,
        password: data.passwordHash,
        role: data.role ?? 'STAFF',
      });
      const profession = await tx.orm.public.Professions.create({
        userId: row.id,
        nama,
        jenisProfesi: data.profession.jenisProfesi,
        bidangKeahlian: data.profession.bidangKeahlian,
      });
      return toUser(row, profession);
    });
  }

  /** Updates nama/username and keeps Professions.nama in sync atomically. */
  async updateProfile(
    id: number,
    data: { nama: string; username: string },
  ): Promise<User | null> {
    const userId = Number(id);
    const nama = data.nama.trim();
    return db.transaction(async (tx) => {
      const row = await tx.orm.public.Users.where({ id: userId }).update({
        nama,
        username: data.username.trim(),
      });
      if (!row) {
        return null;
      }
      const profession = await tx.orm.public.Professions.where({
        userId,
      }).update({ nama });
      return toUser(row, profession);
    });
  }

  async updateEmail(id: number, email: string): Promise<User | null> {
    const row = await db.orm.public.Users.where({ id: Number(id) }).update({
      email: email.trim().toLowerCase(),
    });
    return row ? toUser(row, await this.findProfession(row.id)) : null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await db.orm.public.Users.where({ id: Number(id) }).update({
      password: passwordHash,
    });
  }
}

const toUser = (row: UserRow, profession: ProfessionRow | null): User => ({
  id: Number(row.id),
  username: row.username,
  nik: row.nik ?? null,
  email: row.email,
  nama: row.nama,
  role: row.role as Role,
  isActive: row.isActive,
  profession: profession ? toProfession(profession) : null,
});

const toProfession = (row: ProfessionRow): UserProfession => ({
  id: Number(row.id),
  jenisProfesi: row.jenisProfesi as Profesi,
  bidangKeahlian: (row.bidangKeahlian as Keahlian | null) ?? null,
});
