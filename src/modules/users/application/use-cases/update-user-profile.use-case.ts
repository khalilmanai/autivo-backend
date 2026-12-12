import { NotFoundError } from '../../../../shared/errors/index.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';
import type { UserProfileDto } from '../dto/user-profile.dto.js';
import { toUserProfileDto } from '../dto/user-profile.dto.js';

export interface UpdateUserProfileCommand {
  userId: string;
  firstName?: string;
  lastName?: string;
  avatar?: string | null;
}

export class UpdateUserProfileUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(command: UpdateUserProfileCommand): Promise<UserProfileDto> {
    const user = await this.userRepository.findById(command.userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    user.updateProfile({
      firstName: command.firstName,
      lastName: command.lastName,
      avatar: command.avatar,
    });

    await this.userRepository.save(user);
    return toUserProfileDto(user);
  }
}
