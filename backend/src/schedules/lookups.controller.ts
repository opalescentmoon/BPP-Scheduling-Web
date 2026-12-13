import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../users/user.js';
import { LookupsRepository } from './lookups.repository.js';

/** Read-only reference data for the schedule form and views. */
@Controller()
export class LookupsController {
  constructor(private readonly lookups: LookupsRepository) {}

  @Get('rooms')
  rooms() {
    return this.lookups.rooms();
  }

  @Get('services')
  services() {
    return this.lookups.services();
  }

  /**
   * Psikolog and Terapis that a schedule can be assigned to.
   * Defaults to active accounts only (`isActive = true`); pass `includeInactive=true`
   * for historical filters such as Session History.
   */
  @Get('professions')
  professions(@Query('includeInactive') includeInactive?: string) {
    return this.lookups.professions(includeInactive === 'true');
  }

  /** Client names are only needed by the admin's schedule form. */
  @Roles(Role.ADMIN)
  @Get('clients')
  clients() {
    return this.lookups.clients();
  }
}
