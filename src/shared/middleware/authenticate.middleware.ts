import type { RequestHandler } from 'express';

import type { AccessTokenService } from '../../modules/auth/domain/services/token-service.port.js';
import type { UserRepository } from '../../modules/users/domain/repositories/user.repository.js';
import { ForbiddenError, UnauthorizedError } from '../errors/index.js';

interface AuthenticateMiddlewareDeps {
  accessTokenService: AccessTokenService;
  userRepository: UserRepository;
}

/**
 * Bearer-token authentication:
 *   1. reads Authorization header
 *   2. verifies the JWT signature/expiry
 *   3. loads the user to make sure the account still exists and is active
 *   4. attaches the authenticated identity to req.user
 */
export function makeAuthenticateMiddleware(deps: AuthenticateMiddlewareDeps): RequestHandler {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization;

      if (!header || !header.startsWith('Bearer ')) {
        throw new UnauthorizedError(
          'Authentication required. Provide a Bearer access token.',
          'AUTHENTICATION_REQUIRED',
        );
      }

      const token = header.slice('Bearer '.length).trim();
      const claims = await deps.accessTokenService.verify(token);

      const user = await deps.userRepository.findById(claims.sub);
      if (!user) {
        throw new UnauthorizedError('Authentication failed', 'USER_NOT_FOUND');
      }
      if (!user.isActive) {
        throw new ForbiddenError('This account has been deactivated', 'ACCOUNT_INACTIVE');
      }

      req.user = { id: user.id, email: user.email };
      next();
    } catch (error) {
      next(error);
    }
  };
}
