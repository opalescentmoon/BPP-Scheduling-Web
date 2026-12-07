import { Module } from '@nestjs/common';
import { MeController } from './me.controller.js';
import { ProfileService } from './profile.service.js';
import { UsersMeController } from './users-me.controller.js';
import { UsersRepository } from './users.repository.js';

@Module({
  providers: [UsersRepository, ProfileService],
  exports: [UsersRepository],
  controllers: [MeController, UsersMeController],
})
export class UsersModule {}
