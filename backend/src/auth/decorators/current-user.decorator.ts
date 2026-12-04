import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { User } from '../../users/user.js';
import type { AuthenticatedRequest } from '../auth.types.js';

export const CurrentUser = createParamDecorator(
  (data: keyof User | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
