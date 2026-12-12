import { ConflictError } from '../../../../shared/errors/index.js';
import type { PasswordHasher } from '../../../../shared/security/password-hasher.port.js';
import { toUserProfileDto } from '../../../users/application/dto/user-profile.dto.js';
import { User } from '../../../users/domain/entities/user.entity.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { AuthResultDto, RegisterCommand } from '../dto/auth.dto.js';
import type { AuthTokenIssuer } from '../services/auth-token-issuer.service.js';

export class RegisterUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly authTokenIssuer: AuthTokenIssuer,
  ) {}

  async execute(command: RegisterCommand): Promise<AuthResultDto> {
    const existingUser = await this.userRepository.findByEmail(command.email);
    if (existingUser) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await this.passwordHasher.hash(command.password);

    const user = User.create({
      firstName: command.firstName,
      lastName: command.lastName,
      email: command.email,
      passwordHash,
      preferences: command.preferences,
    });

    // The unique index is the final guard against duplicate-account races.
    const createdUser = await this.userRepository.create(user);
    const tokens = await this.authTokenIssuer.issue(createdUser.id, createdUser.email);

    return { user: toUserProfileDto(createdUser), tokens };
  }
}
