import { SetMetadata } from '@nestjs/common';

export const REQUIRE_SUDO_KEY = 'requireSudo';

/** Forces Sudo Mode verification on an endpoint regardless of request body fields. */
export const RequireSudo = (action = 'sensitive_action') =>
  SetMetadata(REQUIRE_SUDO_KEY, action);
