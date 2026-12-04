import { Injectable } from '@nestjs/common';
import { db } from '../../prisma/db.js';
import type { Role, User } from './user.js';

interface UserRow extends User {
  passwordHash: string | null;
}

@Injectable()
export class UsersRepository {
    /**find user by id null when there is none */
    async findById(id: String): Promise<User    |   null> {
        const userId = Number(id);
        if (!Number.isInteger(userId)){
            return null;
        }
        const row = await db.orm.public.Users.where({ id: userId }).first();
        return row ? toUser(row) : null;
    }
    
    //for password sign in only: user + stored password hash
    async findCredentials(username: string): Promise<{ user: User; passwordHash: string } | null> {
        const row = await db.orm.public.Users.where({ username: username.trim() }).first();
        return row ? { user: toUser(row), passwordHash: row.password} : null;
    }

    //tells which unique field (username/nama) is already used by an account
    async findTakenField(username: string, nama: string): Promise<'username' | 'nama' | null>{
        if (await db.orm.public.Users.where({ username: username.trim() }).first()) {
            return 'username';
        }
        if (await db.orm.public.Users.where({ nama: nama.trim() }).first()){
            return 'nama';
        }
        return null;
    }

    async create(data: {username: string; nama: string; passwordHash: string; role?: Role}): Promise<User> {
        const row = await db.orm.public.Users.create({
            username: data.username.trim(),
            nama: data.nama.trim(),
            password: data.passwordHash,
            role: data.role ?? 'STAFF'
        });
        return toUser(row);
    }

    async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
        await db.orm.public.Users.where({ id: Number(id) }).update({ password: passwordHash });
    }
}

const toUser = (row: { id: number; username: string; nama: string; role: string }): User =>
({
    id: String(row.id),
    username: row.username,
    nama: row.nama,
    role: row.role as Role
})
