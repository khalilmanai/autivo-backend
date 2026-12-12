import { NotFoundError } from '../../../../shared/errors/index.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';
import type { UserPreferencesPatch } from '../../domain/value-objects/user-preferences.vo.js';
import type { UserProfileDto } from '../dto/user-profile.dto.js';
import { toUserProfileDto } from '../dto/user-profile.dto.js';

export interface UpdateUserPreferencesCommand {
  userId: string;
  preferences: UserPreferencesPatch;
}

export class UpdateUserPreferencesUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(command: UpdateUserPreferencesCommand): Promise<UserProfileDto> {
    const user = await this.userRepository.findById(command.userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    user.updatePreferences(command.preferences);
    await this.userRepository.save(user);
    return toUserProfileDto(user);
  }
}
