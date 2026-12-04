import type { Request } from 'express';
import type { Role, User } from '../users/user.js';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const DEFAULT_JWT_SECRET = 'dev-jwt-secret-change-in-production';
export const DEFAULT_JWT_EXPIRES_IN = '7d';

export interface JwtPayload {
  sub: number;
  username: string;
  role: Role;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface AuthTokenMeta {
  jti: string;
  exp?: number;
}

export interface AuthenticatedRequest extends Omit<Request, 'user'> {
  user?: User;
  authToken?: AuthTokenMeta;
}
