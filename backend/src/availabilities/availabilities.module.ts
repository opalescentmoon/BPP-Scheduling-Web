import { Module } from '@nestjs/common';
import { AvailabilitiesController } from './availabilities.controller.js';
import { AvailabilitiesRepository } from './availabilities.repository.js';
import { AvailabilitiesService } from './availabilities.service.js';

@Module({
  controllers: [AvailabilitiesController],
  providers: [AvailabilitiesService, AvailabilitiesRepository],
})
export class AvailabilitiesModule {}
