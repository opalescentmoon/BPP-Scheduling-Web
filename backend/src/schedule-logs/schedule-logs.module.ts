import { Module } from '@nestjs/common';
import { SchedulesModule } from '../schedules/schedules.module.js';
import { ScheduleLogsController } from './schedule-logs.controller.js';
import { ScheduleLogsRepository } from './schedule-logs.repository.js';
import { ScheduleLogsService } from './schedule-logs.service.js';

@Module({
  imports: [SchedulesModule],
  controllers: [ScheduleLogsController],
  providers: [ScheduleLogsService, ScheduleLogsRepository],
})
export class ScheduleLogsModule {}
