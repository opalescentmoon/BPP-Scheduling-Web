import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Response } from 'express';
import type { User } from '../users/user.js';
import {
  ACCESS_TOKEN_COOKIE,
  type AuthTokenMeta,
  DEFAULT_JWT_EXPIRES_IN,
  type JwtPayload,
} from './auth.types.js';
import { TokenRevocationService } from './token-revocation.service.js';

const DEFAULT_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function parseDurationMs(
  rawDuration: string | undefined,
  fallbackMs: number,
): number {
  if (!rawDuration) {
    return fallbackMs;
  }

  const trimmed = rawDuration.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }

  const match = /^(\d+)([smhd])$/i.exec(trimmed);
  if (!match) {
    return fallbackMs;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return amount * multipliers[unit];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly tokenRevocationService: TokenRevocationService,
  ) {}

  async issueAccessToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
      jti: randomUUID(),
    };
    return this.jwtService.signAsync(payload);
  }

  getCookieOptions(): CookieOptions {
    const expiresIn =
      this.configService.get<string>('JWT_EXPIRES_IN') ??
      DEFAULT_JWT_EXPIRES_IN;
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.configService.get<string>('NODE_ENV') === 'production', //only apply kl dah in production
      path: '/',
      maxAge: parseDurationMs(expiresIn, DEFAULT_COOKIE_MAX_AGE_MS),
    };
  }

  setAuthCookie(res: Response, accessToken: string): void {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, this.getCookieOptions());
  }

  clearAuthCookie(res: Response): void {
    const { maxAge: _maxAge, ...clearOptions } = this.getCookieOptions();
    res.clearCookie(ACCESS_TOKEN_COOKIE, clearOptions);
  }

  revokeToken(tokenMeta?: AuthTokenMeta): void {
    if (tokenMeta?.jti) {
      this.tokenRevocationService.revoke(tokenMeta.jti, tokenMeta.exp);
    }
  }
}
