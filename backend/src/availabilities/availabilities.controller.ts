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
  CreateAvailabilityDto,
  ListAllAvailabilitiesQueryDto,
  UpdateAvailabilityDto,
} from './availabilities.dto.js';
import { AvailabilitiesService } from './availabilities.service.js';

/**
 * STAFF manage only their own availability. ADMIN and OWNER can only read
 * (`GET /availabilities/all`); every mutation answers 403 for them.
 */
@Controller('availabilities')
export class AvailabilitiesController {
  constructor(private readonly availabilitiesService: AvailabilitiesService) {}

  @Roles(Role.STAFF)
  @Get()
  listMine(@CurrentUser() user: User) {
    return this.availabilitiesService.listMine(user);
  }

  /** GET /availabilities/all?professionId=&jenisProfesi=PSIKOLOG|TERAPIS&from=YYYY-MM-DD&to=YYYY-MM-DD&search= */
  @Roles(Role.ADMIN, Role.OWNER)
  @Get('all')
  listAll(@Query() query: ListAllAvailabilitiesQueryDto) {
    return this.availabilitiesService.listAll(query);
  }

  @Roles(Role.STAFF)
  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateAvailabilityDto) {
    return this.availabilitiesService.create(user, dto);
  }

  @Roles(Role.STAFF)
  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.availabilitiesService.update(user, id, dto);
  }

  @Roles(Role.STAFF)
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    await this.availabilitiesService.remove(user, id);
  }
}
