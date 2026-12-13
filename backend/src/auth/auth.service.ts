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
  SUDO_TOKEN_COOKIE,
  SUDO_TTL_MS,
  SUDO_TTL_SECONDS,
  type SudoJwtPayload,
  type SudoSessionResponse,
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
    const jti = randomUUID();
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
      jti,
    };
    const expiresIn =
      this.configService.get<string>('JWT_EXPIRES_IN') ??
      DEFAULT_JWT_EXPIRES_IN;
    const ttlMs = parseDurationMs(expiresIn, DEFAULT_COOKIE_MAX_AGE_MS);
    this.tokenRevocationService.registerToken(user.id, jti, Date.now() + ttlMs);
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

  revokeUserSessions(userId: number): void {
    const expiresIn =
      this.configService.get<string>('JWT_EXPIRES_IN') ??
      DEFAULT_JWT_EXPIRES_IN;
    const ttlMs = parseDurationMs(expiresIn, DEFAULT_COOKIE_MAX_AGE_MS);
    this.tokenRevocationService.revokeUserSessions(userId, ttlMs);
  }

  async issueSudoToken(user: User): Promise<SudoSessionResponse> {
    const nowMs = Date.now();
    const jti = randomUUID();
    const payload: SudoJwtPayload = {
      sub: user.id,
      role: user.role,
      purpose: 'sudo',
      jti,
    };
    const sudoToken = await this.jwtService.signAsync(payload, {
      expiresIn: SUDO_TTL_SECONDS,
    });
    this.tokenRevocationService.registerToken(
      user.id,
      jti,
      nowMs + SUDO_TTL_MS,
    );
    return {
      sudoToken,
      verifiedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + SUDO_TTL_MS).toISOString(),
      expiresInSeconds: SUDO_TTL_SECONDS,
    };
  }

  async verifySudoToken(
    token: string,
    expectedUserId: number,
  ): Promise<SudoJwtPayload | null> {
    try {
      const payload = await this.jwtService.verifyAsync<SudoJwtPayload>(token);
      if (
        payload?.purpose !== 'sudo' ||
        typeof payload.sub !== 'number' ||
        payload.sub !== expectedUserId ||
        typeof payload.jti !== 'string' ||
        !payload.jti
      ) {
        return null;
      }
      if (
        this.tokenRevocationService.isRevoked(payload.jti) ||
        this.tokenRevocationService.isUserRevoked(
          payload.sub,
          payload.iat,
          payload.jti,
        )
      ) {
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  }

  getSudoCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.configService.get<string>('NODE_ENV') === 'production',
      path: '/',
      maxAge: SUDO_TTL_MS,
    };
  }

  setSudoCookie(res: Response, sudoToken: string): void {
    res.cookie(SUDO_TOKEN_COOKIE, sudoToken, this.getSudoCookieOptions());
  }

  clearSudoCookie(res: Response): void {
    const { maxAge: _maxAge, ...clearOptions } = this.getSudoCookieOptions();
    res.clearCookie(SUDO_TOKEN_COOKIE, clearOptions);
  }
}
