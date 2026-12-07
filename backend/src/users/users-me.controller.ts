import { Body, Controller, HttpCode, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { User } from './user.js';
import {
  UpdateEmailDto,
  UpdatePasswordDto,
  UpdateProfileDto,
} from './users.dto.js';
import { ProfileService } from './profile.service.js';

// Self-service identity card editing; available to every authenticated role.
@Controller('users/me')
export class UsersMeController {
  constructor(private readonly profileService: ProfileService) {}

  @Patch('profile')
  async updateProfile(
    @CurrentUser() user: User,
    @Body() body: UpdateProfileDto,
  ): Promise<{ user: User }> {
    return { user: await this.profileService.updateProfile(user, body) };
  }

  @Patch('email')
  async updateEmail(
    @CurrentUser() user: User,
    @Body() body: UpdateEmailDto,
  ): Promise<{ user: User }> {
    return { user: await this.profileService.changeEmail(user, body) };
  }

  @Patch('password')
  @HttpCode(204)
  async updatePassword(
    @CurrentUser() user: User,
    @Body() body: UpdatePasswordDto,
  ): Promise<void> {
    await this.profileService.changePassword(user, body);
  }
}
