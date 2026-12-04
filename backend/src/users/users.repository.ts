import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';
import type { Role, User } from './user.js';

export type UniqueUserField = 'username' | 'nik' | 'email';

export interface CreateUserInput {
  username: string;
  nik: string;
  email: string;
  nama: string;
  passwordHash: string;
  role?: Role;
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

@Injectable()
export class UsersRepository {
  /** Find user by id; returns null when there is none. */
  async findById(id: number): Promise<User | null> {
    const userId = Number(id);
    if (!Number.isInteger(userId)) {
      return null;
    }
    const row = await db.orm.public.Users.where({ id: userId }).first();
    return row ? toUser(row) : null;
  }

  // For password sign-in only: user + stored password hash
  async findCredentials(
    username: string,
  ): Promise<{ user: User; passwordHash: string } | null> {
    const row = await db.orm.public.Users.where({
      username: username.trim(),
    }).first();
    return row ? { user: toUser(row), passwordHash: row.password } : null;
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

  async create(data: CreateUserInput): Promise<User> {
    const row = await db.orm.public.Users.create({
      username: data.username.trim(),
      nik: data.nik.trim(),
      email: data.email.trim().toLowerCase(),
      nama: data.nama.trim(),
      password: data.passwordHash,
      role: data.role ?? 'STAFF',
    });
    return toUser(row);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await db.orm.public.Users.where({ id: Number(id) }).update({
      password: passwordHash,
    });
  }
}

const toUser = (row: {
  id: number;
  username: string;
  nik: string;
  email: string;
  nama: string;
  role: string;
}): User => ({
  id: Number(row.id),
  username: row.username,
  nik: row.nik,
  email: row.email,
  nama: row.nama,
  role: row.role as Role,
});
