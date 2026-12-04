import { ConflictException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
    constructor(
        private readonly usersRepository: UsersRepository,
        private readonly passwordHasher: PasswordHasher
    ) {}

    async register(username: string, nama: string, password: string): Promise<User>{
      const taken = await this.usersRepository.findTakenField(username, nama);
      if (taken === 'username') {
        throw new ConflictException('Username sudah digunakan');
      }
      if (taken === 'nama'){
        throw new ConflictException('Nama sudah terdaftar');
      }
      return this.usersRepository.create({
        username,
        nama,
        passwordHash: await this.passwordHasher.hash(password),
      });
    }

    async verify(username: string, password: string): Promise<User | null> {
      const found = await this.usersRepository.findCredentials(username);
      //w no acc, verify checks a dummy hash so the response time doesnt reveal which usernames exist
      const valid = await this.passwordHasher.verify(password, found?.passwordHash);
      if (!valid || !found){
        return null;
      }
      //if the hashing setting changed since this hash was stored, upgrade it now while we have the plain password
      if (this.passwordHasher.needsRehash(found.passwordHash)){
        await this.usersRepository.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
      }
      return found.user;
    }
  }