import { Injectable } from '@nestjs/common';

const FALLBACK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface UserRevocationRecord {
  revokedAtMs: number;
  expiresAtMs: number;
}

@Injectable()
export class TokenRevocationService {
  private readonly revokedTokens = new Map<string, number>();
  private readonly activeUserTokens = new Map<number, Map<string, number>>();
  private readonly revokedUsers = new Map<number, UserRevocationRecord>();

  /** Tracks an active token jti issued for a user so it can be revoked instantly by userId. */
  registerToken(userId: number, jti: string, expiresAtMs?: number): void {
    this.pruneExpired();
    const uid = Number(userId);
    let tokens = this.activeUserTokens.get(uid);
    if (!tokens) {
      tokens = new Map<string, number>();
      this.activeUserTokens.set(uid, tokens);
    }
    tokens.set(jti, expiresAtMs ?? Date.now() + FALLBACK_TTL_MS);
  }

  revoke(jti: string, expSeconds?: number): void {
    this.pruneExpired();
    const expiresAtMs =
      typeof expSeconds === 'number'
        ? expSeconds * 1000
        : Date.now() + FALLBACK_TTL_MS;
    this.revokedTokens.set(jti, expiresAtMs);
    for (const [uid, tokens] of this.activeUserTokens.entries()) {
      if (tokens.delete(jti) && tokens.size === 0) {
        this.activeUserTokens.delete(uid);
      }
    }
  }

  /**
   * Immediately revokes all active sessions (access & sudo tokens) belonging to `userId`.
   * Tracked JTIs are individually blacklisted, and a user-level cutoff timestamp blocks
   * any older tokens that may have been issued prior to process start.
   */
  revokeUserSessions(userId: number, ttlMs: number = FALLBACK_TTL_MS): void {
    this.pruneExpired();
    const uid = Number(userId);
    const nowMs = Date.now();

    const tokens = this.activeUserTokens.get(uid);
    if (tokens) {
      for (const [jti, expiresAtMs] of tokens.entries()) {
        if (expiresAtMs > nowMs) {
          this.revokedTokens.set(jti, expiresAtMs);
        }
      }
      this.activeUserTokens.delete(uid);
    }

    this.revokedUsers.set(uid, {
      revokedAtMs: nowMs,
      expiresAtMs: nowMs + ttlMs,
    });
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

  isUserRevoked(userId: number, iatSeconds?: number, jti?: string): boolean {
    const uid = Number(userId);
    if (jti && this.isRevoked(jti)) {
      return true;
    }

    // Tokens explicitly registered after the latest revokeUserSessions() call remain valid.
    if (jti) {
      const activeExpiry = this.activeUserTokens.get(uid)?.get(jti);
      if (activeExpiry !== undefined && activeExpiry > Date.now()) {
        return false;
      }
    }

    const record = this.revokedUsers.get(uid);
    if (!record) {
      return false;
    }
    if (record.expiresAtMs <= Date.now()) {
      this.revokedUsers.delete(uid);
      return false;
    }
    if (typeof iatSeconds !== 'number') {
      return true;
    }

    return iatSeconds * 1000 <= record.revokedAtMs;
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [jti, expiresAtMs] of this.revokedTokens.entries()) {
      if (expiresAtMs <= now) {
        this.revokedTokens.delete(jti);
      }
    }
    for (const [uid, tokens] of this.activeUserTokens.entries()) {
      for (const [jti, expiresAtMs] of tokens.entries()) {
        if (expiresAtMs <= now) {
          tokens.delete(jti);
        }
      }
      if (tokens.size === 0) {
        this.activeUserTokens.delete(uid);
      }
    }
    for (const [uid, record] of this.revokedUsers.entries()) {
      if (record.expiresAtMs <= now) {
        this.revokedUsers.delete(uid);
      }
    }
  }
}
