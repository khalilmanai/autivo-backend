import { UnauthorizedError } from '../../../../shared/errors/index.js';
import type { PasswordHasher } from '../../../../shared/security/password-hasher.port.js';
import { sha256Hex } from '../../../../shared/utils/crypto.util.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { ResetPasswordCommand } from '../dto/auth.dto.js';
import type { PasswordResetTokenRepository } from '../../domain/repositories/password-reset-token.repository.js';
import type { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.js';

export class ResetPasswordUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly passwordResetTokenRepository: PasswordResetTokenRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
  ) {}

  async execute(command: ResetPasswordCommand): Promise<void> {
    const record = await this.passwordResetTokenRepository.findByTokenHash(sha256Hex(command.token));

    const isUsable =
      record !== null && record.usedAt === null && record.expiresAt.getTime() > Date.now();

    if (!isUsable || !record) {
      throw new UnauthorizedError(
        'Password reset link is invalid or has expired',
        'INVALID_PASSWORD_RESET_TOKEN',
      );
    }

    const user = await this.userRepository.findById(record.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError(
        'Password reset link is invalid or has expired',
        'INVALID_PASSWORD_RESET_TOKEN',
      );
    }

    const passwordHash = await this.passwordHasher.hash(command.password);
    user.changePasswordHash(passwordHash);
    await this.userRepository.save(user);

    await this.passwordResetTokenRepository.markUsed(record.id);

    // Any session authenticated with the old password becomes invalid.
    await this.refreshTokenRepository.revokeAllForUser(user.id);
  }
}
