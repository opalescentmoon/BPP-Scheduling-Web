import {
  BadRequestException,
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
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequireSudo } from '../auth/decorators/require-sudo.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { SudoGuard } from '../auth/guards/sudo.guard.js';
import { Role, type User } from '../users/user.js';
import {
  CreateStaffDto,
  ListStaffQueryDto,
  UpdateStaffDto,
} from './staff-management.dto.js';
import { StaffManagementService } from './staff-management.service.js';

@Roles(Role.ADMIN)
@Controller('admin/staff')
export class StaffManagementController {
  constructor(private readonly staffService: StaffManagementService) {}

  @Get()
  list(@Query() query: ListStaffQueryDto) {
    return this.staffService.list(query);
  }

  @Get(':id/edit')
  findOneForEdit(@Param('id', ParseIntPipe) id: number) {
    return this.staffService.findOneForEdit(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.staffService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateStaffDto) {
    return this.staffService.create(dto);
  }

  @UseGuards(SudoGuard)
  @Patch(':id')
  update(
    @CurrentUser() actor: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStaffDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const rawBody = req.body as Record<string, unknown> | undefined;
    if (
      rawBody &&
      Object.prototype.hasOwnProperty.call(rawBody, 'password')
    ) {
      throw new BadRequestException(
        'Admin tidak diizinkan mengubah password akun staff lain',
      );
    }
    return this.staffService.update(id, dto, actor, Boolean(req.sudoVerified));
  }

  @UseGuards(SudoGuard)
  @RequireSudo('anonymize')
  @Post(':id/anonymize')
  @HttpCode(200)
  anonymize(
    @CurrentUser() actor: User,
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.staffService.anonymize(id, actor, Boolean(req.sudoVerified));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() actor: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.staffService.remove(id, actor);
  }
}
