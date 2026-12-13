import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  ACCESS_TOKEN_COOKIE,
  type AuthenticatedRequest,
  DEFAULT_JWT_SECRET,
  type JwtPayload,
} from './auth.types.js';
import { TokenRevocationService } from './token-revocation.service.js';

export function extractAccessTokenFromCookie(req: Request): string | null {
  const cookieHeader = req.headers?.cookie;
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }
    const name = part.slice(0, separatorIndex).trim();
    if (name === ACCESS_TOKEN_COOKIE) {
      const rawValue = part.slice(separatorIndex + 1).trim();
      if (!rawValue) {
        return null;
      }
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly usersRepository: UsersRepository,
    private readonly tokenRevocationService: TokenRevocationService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        extractAccessTokenFromCookie,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_SECRET') ?? DEFAULT_JWT_SECRET,
      passReqToCallback: true,
    });
  }

  async validate(
    req: AuthenticatedRequest,
    payload: JwtPayload,
  ): Promise<User> {
    if (typeof payload?.sub !== 'number' || Number.isNaN(payload.sub) || !payload?.jti) {
        throw new UnauthorizedException('Invalid authentication token');
      }

    if (this.tokenRevocationService.isRevoked(payload.jti)) {
      throw new UnauthorizedException('Session has been signed out');
    }

    if (
      this.tokenRevocationService.isUserRevoked(
        payload.sub,
        payload.iat,
        payload.jti,
      )
    ) {
      throw new UnauthorizedException(
        'Sesi Anda telah dicabut karena akun dinonaktifkan',
      );
    }

    const user = await this.usersRepository.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    if (!user.isActive) {
      throw new UnauthorizedException(
        'Akun Anda telah dinonaktifkan. Hubungi Admin untuk informasi lebih lanjut.',
      );
    }

    req.authToken = {
      jti: payload.jti,
      exp: payload.exp,
    };

    return user;
  }
}
