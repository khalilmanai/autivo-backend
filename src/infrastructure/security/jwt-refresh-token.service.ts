import { randomUUID } from 'node:crypto';

import jwt from 'jsonwebtoken';

import type {
  IssuedRefreshToken,
  RefreshTokenPayload,
  RefreshTokenService,
} from '../../modules/auth/domain/services/token-service.port.js';
import { UnauthorizedError } from '../../shared/errors/index.js';
import { JWT_AUDIENCE, JWT_ISSUER } from './jwt-access-token.service.js';

/**
 * Refresh tokens are JWTs signed with a SEPARATE secret and carrying a jti.
 * The jti-based session record (hash of the full token) lives in MongoDB,
 * which is what enables rotation, revocation and reuse detection.
 */
export class JwtRefreshTokenService implements RefreshTokenService {
  constructor(
    private readonly secret: string,
    private readonly ttlSeconds: number,
  ) {}

  async issue(userId: string): Promise<IssuedRefreshToken> {
    const jti = randomUUID();
    const token = jwt.sign({ jti }, this.secret, {
      algorithm: 'HS256',
      subject: userId,
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER,
      expiresIn: this.ttlSeconds,
    });

    return {
      token,
      jti,
      expiresAt: new Date(Date.now() + this.ttlSeconds * 1000),
    };
  }

  async verify(token: string): Promise<RefreshTokenPayload> {
    try {
      const payload = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
        audience: JWT_AUDIENCE,
        issuer: JWT_ISSUER,
      });

      if (
        typeof payload === 'string' ||
        typeof payload.sub !== 'string' ||
        typeof payload.jti !== 'string' ||
        typeof payload.exp !== 'number'
      ) {
        throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
      }

      return { sub: payload.sub, jti: payload.jti, exp: payload.exp };
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Refresh token has expired', 'EXPIRED_REFRESH_TOKEN');
      }
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }
  }
}
