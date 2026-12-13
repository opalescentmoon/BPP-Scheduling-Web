import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role, type User } from '../users/user.js';
import {
  CreateScheduleDto,
  ListScheduleHistoryQueryDto,
  ListSchedulesQueryDto,
  UpdateScheduleDto,
  UpdateScheduleStatusDto,
} from './schedules.dto.js';
import { SchedulesService } from './schedules.service.js';

@Controller('schedules')
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  /** GET /schedules?from=YYYY-MM-DD&to=YYYY-MM-DD — every role; STAFF gets only their own. */
  @Get()
  list(@CurrentUser() user: User, @Query() query: ListSchedulesQueryDto) {
    return this.schedulesService.list(user, query);
  }

  /** GET /schedules/history — past sessions (waktuSelesai < now), RBAC-enforced & paginated. */
  @Roles(Role.ADMIN, Role.OWNER, Role.STAFF)
  @Get('history')
  listHistory(
    @CurrentUser() user: User,
    @Query() query: ListScheduleHistoryQueryDto,
  ) {
    return this.schedulesService.listHistory(user, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.schedulesService.findOne(user, id);
  }

  @Roles(Role.ADMIN)
  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateScheduleDto) {
    return this.schedulesService.create(dto, user);
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleDto,
  ) {
    return this.schedulesService.update(id, dto, user);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleStatusDto,
  ) {
    return this.schedulesService.updateStatus(id, dto.status, user);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    await this.schedulesService.remove(id, user);
  }
}
