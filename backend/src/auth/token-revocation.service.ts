import { Injectable } from '@nestjs/common';

const FALLBACK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class TokenRevocationService {
  private readonly revokedTokens = new Map<string, number>();

  revoke(jti: string, expSeconds?: number): void {
    this.pruneExpired();
    const expiresAtMs =
      typeof expSeconds === 'number'
        ? expSeconds * 1000
        : Date.now() + FALLBACK_TTL_MS;
    this.revokedTokens.set(jti, expiresAtMs);
  }

  isRevoked(jti: string): boolean {
    const expiresAtMs = this.revokedTokens.get(jti);
    if (expiresAtMs === undefined) {
      return false;
    }

    if (expiresAtMs <= Date.now()) {
      this.revokedTokens.delete(jti);
      return false;
    }

    return true;
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [jti, expiresAtMs] of this.revokedTokens.entries()) {
      if (expiresAtMs <= now) {
        this.revokedTokens.delete(jti);
      }
    }
  }
}
