import { Module } from '@nestjs/common';
import { LookupsController } from './lookups.controller.js';
import { LookupsRepository } from './lookups.repository.js';
import { SchedulesController } from './schedules.controller.js';
import { SchedulesRepository } from './schedules.repository.js';
import { SchedulesService } from './schedules.service.js';
import { SessionAutoCompleteService } from './session-auto-complete.service.js';

@Module({
  controllers: [SchedulesController, LookupsController],
  providers: [
    SchedulesService,
    SchedulesRepository,
    LookupsRepository,
    SessionAutoCompleteService,
  ],
  exports: [SessionAutoCompleteService],
})
export class SchedulesModule {}
