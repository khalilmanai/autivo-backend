import type { UserPreferencesInput } from '../../../users/application/dto/user-preferences.schema.js';
import { toUserProfileDto } from '../../../users/application/dto/user-profile.dto.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { User } from '../../../users/domain/entities/user.entity.js';
import type { GoogleTokenVerifier } from '../../../../shared/security/google-token-verifier.port.js';
import type { AuthResultDto, GoogleSignInCommand } from '../dto/auth.dto.js';
import type { AuthTokenIssuer } from '../services/auth-token-issuer.service.js';

export class GoogleSignInUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly googleTokenVerifier: GoogleTokenVerifier,
    private readonly authTokenIssuer: AuthTokenIssuer,
  ) {}

  async execute(command: GoogleSignInCommand, preferences?: UserPreferencesInput): Promise<AuthResultDto> {
    const googlePayload = await this.googleTokenVerifier.verify(command.idToken);

    // 1. Check if user already exists by Google ID
    let user = await this.userRepository.findByGoogleId(googlePayload.sub);

    if (!user) {
      // 2. Check if user exists with the same email (link Google account)
      user = await this.userRepository.findByEmail(googlePayload.email);

      if (user) {
        // Link Google account to existing local user
        user.linkGoogleAccount(googlePayload.sub);
        if (googlePayload.emailVerified) {
          user.markEmailVerified();
        }
        if (googlePayload.avatar && !user.avatar) {
          user.updateProfile({ avatar: googlePayload.avatar });
        }
        await this.userRepository.save(user);
      } else {
        // 3. Create new OAuth user
        user = User.createOAuthUser({
          firstName: googlePayload.firstName || 'User',
          lastName: googlePayload.lastName || '',
          email: googlePayload.email,
          emailVerified: googlePayload.emailVerified,
          avatar: googlePayload.avatar,
          googleId: googlePayload.sub,
          preferences,
        });
        user = await this.userRepository.create(user);
      }
    }

    const tokens = await this.authTokenIssuer.issue(user.id, user.email);
    return { user: toUserProfileDto(user), tokens };
  }
}
