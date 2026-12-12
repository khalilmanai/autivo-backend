import { UnauthorizedError } from '../../../../shared/errors/index.js';
import type { PasswordHasher } from '../../../../shared/security/password-hasher.port.js';
import { toUserProfileDto } from '../../../users/application/dto/user-profile.dto.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { AuthResultDto, LoginCommand } from '../dto/auth.dto.js';
import type { AuthTokenIssuer } from '../services/auth-token-issuer.service.js';

export class LoginUseCase {
  private dummyHashPromise?: Promise<string>;

  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly authTokenIssuer: AuthTokenIssuer,
  ) {}

  /**
   * Anti-enumeration: unknown emails and deactivated accounts run a real
   * argon2 verification against a dummy hash so response timing cannot
   * reveal whether an account exists.
   */
  private async equalizeTiming(submittedPassword: string): Promise<void> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = this.passwordHasher.hash(`timing-equalizer::${Date.now()}::${Math.random()}`);
    }
    await this.passwordHasher.verify(submittedPassword, await this.dummyHashPromise);
  }

  async execute(command: LoginCommand): Promise<AuthResultDto> {
    const user = await this.userRepository.findByEmail(command.email);

    if (!user || !user.isActive) {
      await this.equalizeTiming(command.password);
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await this.passwordHasher.verify(command.password, user.getPasswordHash());
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const tokens = await this.authTokenIssuer.issue(user.id, user.email);
    return { user: toUserProfileDto(user), tokens };
  }
}
