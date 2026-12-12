import { generateOpaqueToken, sha256Hex } from '../../../../shared/utils/crypto.util.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { ForgotPasswordCommand } from '../dto/auth.dto.js';
import type { PasswordResetTokenRepository } from '../../domain/repositories/password-reset-token.repository.js';

export interface ForgotPasswordUseCaseDeps {
  userRepository: UserRepository;
  passwordResetTokenRepository: PasswordResetTokenRepository;
  resetTokenTtlSeconds: number;
  /**
   * Dev/test sink for the raw token. In production no email infrastructure
   * exists yet; this hook keeps the use case pure and lets the composition
   * root decide what to do with the token (log it in development).
   */
  onResetTokenIssued?: (payload: { email: string; token: string; expiresAt: Date }) => void;
}

/**
 * Always succeeds silently — the response never reveals whether the email
 * exists (account-enumeration protection). Existing reset tokens for the
 * user are invalidated before a new one is issued.
 */
export class ForgotPasswordUseCase {
  constructor(private readonly deps: ForgotPasswordUseCaseDeps) {}

  async execute(command: ForgotPasswordCommand): Promise<void> {
    const email = command.email.trim().toLowerCase();
    const user = await this.deps.userRepository.findByEmail(email);

    if (!user || !user.isActive) return;

    await this.deps.passwordResetTokenRepository.invalidateAllForUser(user.id);

    const token = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + this.deps.resetTokenTtlSeconds * 1000);

    await this.deps.passwordResetTokenRepository.create({
      userId: user.id,
      tokenHash: sha256Hex(token),
      expiresAt,
    });

    this.deps.onResetTokenIssued?.({ email, token, expiresAt });
  }
}
