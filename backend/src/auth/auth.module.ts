import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { DEFAULT_JWT_EXPIRES_IN, DEFAULT_JWT_SECRET } from './auth.types.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { SudoGuard } from './guards/sudo.guard.js';
import { JwtStrategy } from './jwt.strategy.js';
import { TokenRevocationService } from './token-revocation.service.js';

type JwtExpiresIn = NonNullable<JwtModuleOptions['signOptions']>['expiresIn'];

@Module({
  imports: [
    UsersModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService): JwtModuleOptions => ({
        secret: configService.get<string>('JWT_SECRET') ?? DEFAULT_JWT_SECRET,
        signOptions: {
          expiresIn: (configService.get<string>('JWT_EXPIRES_IN') ??
            DEFAULT_JWT_EXPIRES_IN) as JwtExpiresIn,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    CredentialsService,
    TokenRevocationService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    SudoGuard,
  ],
  exports: [
    AuthService,
    JwtAuthGuard,
    RolesGuard,
    SudoGuard,
    PassportModule,
    JwtModule,
  ],
})
export class AuthModule {}
