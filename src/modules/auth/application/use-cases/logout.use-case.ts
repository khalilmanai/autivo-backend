import { sha256Hex } from '../../../../shared/utils/crypto.util.js';
import type { LogoutCommand } from '../dto/auth.dto.js';
import type { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.js';

/**
 * Idempotent: logging out with an unknown/expired/absent refresh token is
 * still a success — the end state ("no active session") is identical.
 */
export class LogoutUseCase {
  constructor(private readonly refreshTokenRepository: RefreshTokenRepository) {}

  async execute(command: LogoutCommand): Promise<void> {
    if (!command.refreshToken) return;

    const session = await this.refreshTokenRepository.findByTokenHash(sha256Hex(command.refreshToken));
    if (session && !session.revokedAt) {
      await this.refreshTokenRepository.revokeById(session.id);
    }
  }
}
