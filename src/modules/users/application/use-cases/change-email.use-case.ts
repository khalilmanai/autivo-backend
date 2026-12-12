import { ConflictError, UnauthorizedError, NotFoundError } from '../../../../shared/errors/index.js';
import type { PasswordHasher } from '../../../../shared/security/password-hasher.port.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';
import type { UserProfileDto } from '../dto/user-profile.dto.js';
import { toUserProfileDto } from '../dto/user-profile.dto.js';

export interface ChangeEmailCommand {
  userId: string;
  newEmail: string;
  currentPassword: string;
}

export class ChangeEmailUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(command: ChangeEmailCommand): Promise<UserProfileDto> {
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

    const existing = await this.userRepository.findByEmail(command.newEmail);
    if (existing && existing.id !== user.id) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    user.changeEmail(command.newEmail);
    await this.userRepository.save(user);
    return toUserProfileDto(user);
  }
}
