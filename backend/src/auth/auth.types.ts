import type { Request } from 'express';
import type { Role, User } from '../users/user.js';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const SUDO_TOKEN_COOKIE = 'sudo_token';
export const SUDO_TOKEN_HEADER = 'x-sudo-token';
export const SUDO_TTL_SECONDS = 15 * 60;
export const SUDO_TTL_MS = SUDO_TTL_SECONDS * 1000;
export const SUDO_REQUIRED_CODE = 'SUDO_REQUIRED';
export const DEFAULT_JWT_SECRET = 'dev-jwt-secret-change-in-production';
export const DEFAULT_JWT_EXPIRES_IN = '7d';

export const SENSITIVE_STAFF_FIELDS = [
  'email',
  'nik',
  'username',
  'role',
  'isActive',
] as const;

export type SensitiveStaffField = (typeof SENSITIVE_STAFF_FIELDS)[number];

export interface JwtPayload {
  sub: number;
  username: string;
  role: Role;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface SudoJwtPayload {
  sub: number;
  role: Role;
  purpose: 'sudo';
  jti: string;
  iat?: number;
  exp?: number;
}

export interface SudoSessionResponse {
  sudoToken: string;
  verifiedAt: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface AuthTokenMeta {
  jti: string;
  exp?: number;
}

export interface AuthenticatedRequest extends Omit<Request, 'user'> {
  user?: User;
  authToken?: AuthTokenMeta;
  sudoVerified?: boolean;
}
