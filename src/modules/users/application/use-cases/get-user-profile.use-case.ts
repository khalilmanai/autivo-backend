import { ForbiddenError, NotFoundError } from '../../../../shared/errors/index.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';
import { toUserProfileDto, type UserProfileDto } from '../dto/user-profile.dto.js';

export class GetUserProfileUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(userId: string): Promise<UserProfileDto> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    if (!user.isActive) {
      throw new ForbiddenError('This account has been deactivated', 'ACCOUNT_INACTIVE');
    }
    return toUserProfileDto(user);
  }
}
