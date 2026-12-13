import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role, type User } from '../users/user.js';
import { ScheduleLogsService } from './schedule-logs.service.js';

@Controller('schedule-logs')
export class ScheduleLogsController {
  constructor(private readonly scheduleLogsService: ScheduleLogsService) {}

  /** GET /schedule-logs — ADMIN/OWNER: all logs; STAFF: only their own. */
  @Roles(Role.ADMIN, Role.OWNER, Role.STAFF)
  @Get()
  list(@CurrentUser() user: User) {
    return this.scheduleLogsService.list(user);
  }
}
