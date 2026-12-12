import { UnauthorizedError } from '../../../../shared/errors/index.js';
import { sha256Hex } from '../../../../shared/utils/crypto.util.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { AuthTokensDto, RefreshCommand } from '../dto/auth.dto.js';
import type { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.js';
import type { RefreshTokenService } from '../../domain/services/token-service.port.js';
import type { AuthTokenIssuer } from '../services/auth-token-issuer.service.js';

/**
 * Refresh-token rotation:
 *   1. verify JWT signature/expiry
 *   2. look up the stored session by token hash
 *   3. if the session was already revoked → REUSE detected → revoke every
 *      session of that user (defends against stolen tokens)
 *   4. otherwise revoke the old session and issue a fresh pair
 */
export class RefreshTokensUseCase {
  constructor(
    private readonly refreshTokenService: RefreshTokenService,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly userRepository: UserRepository,
    private readonly authTokenIssuer: AuthTokenIssuer,
  ) {}

  async execute(command: RefreshCommand): Promise<AuthTokensDto> {
    const payload = await this.refreshTokenService.verify(command.refreshToken);
    const tokenHash = sha256Hex(command.refreshToken);

    const session = await this.refreshTokenRepository.findByTokenHash(tokenHash);
    if (!session) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    if (session.revokedAt) {
      await this.refreshTokenRepository.revokeAllForUser(session.userId);
      throw new UnauthorizedError('Invalid refresh token', 'REFRESH_TOKEN_REUSE_DETECTED');
    }

    if (session.userId !== payload.sub || session.expiresAt.getTime() <= Date.now()) {
      await this.refreshTokenRepository.revokeById(session.id);
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    // Re-load the user so a fresh email lands in the new access token and
    // deactivated/deleted accounts cannot keep minting sessions.
    const user = await this.userRepository.findById(session.userId);
    if (!user || !user.isActive) {
      await this.refreshTokenRepository.revokeById(session.id);
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    await this.refreshTokenRepository.revokeById(session.id);
    return this.authTokenIssuer.issue(user.id, user.email);
  }
}
