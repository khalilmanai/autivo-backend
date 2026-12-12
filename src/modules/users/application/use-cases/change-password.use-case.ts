import { UnauthorizedError, NotFoundError } from '../../../../shared/errors/index.js';
import type { PasswordHasher } from '../../../../shared/security/password-hasher.port.js';
import type { RefreshTokenRepository } from '../../../auth/domain/repositories/refresh-token.repository.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';

export interface ChangePasswordCommand {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export class ChangePasswordUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly refreshTokenRepository: RefreshTokenRepository,
  ) {}

  async execute(command: ChangePasswordCommand): Promise<void> {
    const user = await this.userRepository.findById(command.userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    const passwordMatches = await this.passwordHasher.verify(
      command.currentPassword,
      user.getPasswordHash(),
    );
    if (!passwordMatches) {
      throw new UnauthorizedError('Incorrect password', 'INVALID_PASSWORD');
    }

    const newPasswordHash = await this.passwordHasher.hash(command.newPassword);
    user.changePasswordHash(newPasswordHash);
    await this.userRepository.save(user);

    // Invalidate all sessions so the user must re-login with the new password.
    await this.refreshTokenRepository.revokeAllForUser(user.id);
  }
}
