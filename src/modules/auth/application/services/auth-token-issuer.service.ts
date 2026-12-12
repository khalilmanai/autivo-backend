import { sha256Hex } from '../../../../shared/utils/crypto.util.js';
import type { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.js';
import type { AccessTokenService, RefreshTokenService } from '../../domain/services/token-service.port.js';
import type { AuthTokensDto } from '../dto/auth.dto.js';

export interface AuthTokenIssuerDeps {
  accessTokenService: AccessTokenService;
  refreshTokenService: RefreshTokenService;
  refreshTokenRepository: RefreshTokenRepository;
  accessTokenTtlSeconds: number;
}

/**
 * Application-level collaborator that mints an access/refresh token pair
 * and records a HASHED refresh-token session for rotation and revocation.
 */
export class AuthTokenIssuer {
  constructor(private readonly deps: AuthTokenIssuerDeps) {}

  async issue(userId: string, email: string): Promise<AuthTokensDto> {
    const accessToken = await this.deps.accessTokenService.sign({ sub: userId, email });
    const issuedRefresh = await this.deps.refreshTokenService.issue(userId);

    // Only the hash of the refresh token is persisted — a database leak
    // can never yield usable tokens.
    await this.deps.refreshTokenRepository.create({
      userId,
      tokenHash: sha256Hex(issuedRefresh.token),
      expiresAt: issuedRefresh.expiresAt,
    });

    return {
      accessToken,
      refreshToken: issuedRefresh.token,
      tokenType: 'Bearer',
      accessTokenExpiresIn: this.deps.accessTokenTtlSeconds,
      refreshTokenExpiresAt: issuedRefresh.expiresAt.toISOString(),
    };
  }
}
