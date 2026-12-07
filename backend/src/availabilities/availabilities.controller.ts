import { Controller, Get, Post, Body } from '@nestjs/common';
import { AvailabilitiesService } from './availabilities.service.js';
import { CreateAvailabilityDto } from './availabilities.dto.js';

@Controller('availabilities')
export class AvailabilitiesController {
  constructor(private readonly availabilitiesService: AvailabilitiesService) {}

  @Get()
  list() {
    return this.availabilitiesService.list();
  }
  @Post()
    create(@Body() dto: CreateAvailabilityDto) {
    return this.availabilitiesService.create(dto);
    }
}