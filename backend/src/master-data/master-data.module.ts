import { Module } from '@nestjs/common';
import { ClientsController } from './clients.controller.js';
import { ClientsService } from './clients.service.js';
import { MasterDataRepository } from './master-data.repository.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';
import { ServicesController } from './services.controller.js';
import { ServicesService } from './services.service.js';

@Module({
  controllers: [RoomsController, ClientsController, ServicesController],
  providers: [
    MasterDataRepository,
    RoomsService,
    ClientsService,
    ServicesService,
  ],
})
export class MasterDataModule {}
