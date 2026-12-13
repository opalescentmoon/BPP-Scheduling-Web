import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from '../auth.service.js';
import {
  type AuthenticatedRequest,
  SENSITIVE_STAFF_FIELDS,
  type SensitiveStaffField,
  SUDO_REQUIRED_CODE,
  SUDO_TOKEN_COOKIE,
  SUDO_TOKEN_HEADER,
} from '../auth.types.js';
import { REQUIRE_SUDO_KEY } from '../decorators/require-sudo.decorator.js';

export function extractSudoTokenFromCookie(req: Request): string | null {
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
    if (name === SUDO_TOKEN_COOKIE) {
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

export function extractSudoTokenFromHeader(req: Request): string | null {
  const raw = req.headers?.[SUDO_TOKEN_HEADER];
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim();
  }
  if (Array.isArray(raw) && typeof raw[0] === 'string' && raw[0].trim()) {
    return raw[0].trim();
  }
  return null;
}

export function getSensitiveFieldsInPayload(
  body: unknown,
): SensitiveStaffField[] {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return [];
  }
  const record = body as Record<string, unknown>;
  return SENSITIVE_STAFF_FIELDS.filter(
    (field) =>
      Object.prototype.hasOwnProperty.call(record, field) &&
      record[field] !== undefined,
  );
}

@Injectable()
export class SudoGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    @Optional() private readonly reflector?: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const requiredAction = this.reflector?.getAllAndOverride<
      string | undefined
    >(REQUIRE_SUDO_KEY, [context.getHandler(), context.getClass()]);
    const sensitiveFields = getSensitiveFieldsInPayload(request.body);

    // Routine updates (e.g. nama, jenisProfesi, bidangKeahlian) bypass Sudo Mode
    // unless the route explicitly requires Sudo Mode via @RequireSudo().
    if (!requiredAction && sensitiveFields.length === 0) {
      request.sudoVerified = false;
      return true;
    }

    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Autentikasi diperlukan');
    }

    const candidates = [
      extractSudoTokenFromHeader(request as unknown as Request),
      extractSudoTokenFromCookie(request as unknown as Request),
    ].filter((token, index, list): token is string =>
      Boolean(token) && list.indexOf(token) === index,
    );

    for (const token of candidates) {
      const verified = await this.authService.verifySudoToken(token, user.id);
      if (verified) {
        request.sudoVerified = true;
        return true;
      }
    }

    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: SUDO_REQUIRED_CODE,
      message:
        'Verifikasi password Admin diperlukan untuk mengubah data sensitif.',
      sensitiveFields:
        sensitiveFields.length > 0
          ? sensitiveFields
          : requiredAction
            ? [requiredAction]
            : [],
    });
  }
}
