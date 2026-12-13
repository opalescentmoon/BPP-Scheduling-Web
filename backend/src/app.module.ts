import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';
import { UsersModule } from './users/users.module.js';
import { SchedulesModule } from './schedules/schedules.module.js';
import { AvailabilitiesModule } from './availabilities/availabilities.module.js';
import { MasterDataModule } from './master-data/master-data.module.js';
import { ScheduleLogsModule } from './schedule-logs/schedule-logs.module.js';
import { StaffManagementModule } from './staff-management/staff-management.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    UsersModule,
    AuthModule,
    SchedulesModule,
    AvailabilitiesModule,
    ScheduleLogsModule,
    MasterDataModule,
    StaffManagementModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
