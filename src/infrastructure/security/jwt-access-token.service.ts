import jwt from 'jsonwebtoken';

import type {
  AccessTokenClaims,
  AccessTokenService,
} from '../../modules/auth/domain/services/token-service.port.js';
import { UnauthorizedError } from '../../shared/errors/index.js';

export const JWT_ISSUER = 'autivo-api';
export const JWT_AUDIENCE = 'autivo-clients';

/** HS256 access tokens with a dedicated secret and short TTL. */
export class JwtAccessTokenService implements AccessTokenService {
  constructor(
    private readonly secret: string,
    private readonly ttlSeconds: number,
  ) {}

  async sign(claims: AccessTokenClaims): Promise<string> {
    return jwt.sign({ email: claims.email }, this.secret, {
      algorithm: 'HS256',
      subject: claims.sub,
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER,
      expiresIn: this.ttlSeconds,
    });
  }

  async verify(token: string): Promise<AccessTokenClaims> {
    try {
      const payload = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
        audience: JWT_AUDIENCE,
        issuer: JWT_ISSUER,
      });
      return this.mapPayload(payload);
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Access token has expired', 'ACCESS_TOKEN_EXPIRED');
      }
      throw new UnauthorizedError('Invalid access token', 'INVALID_ACCESS_TOKEN');
    }
  }

  private mapPayload(payload: string | jwt.JwtPayload): AccessTokenClaims {
    if (
      typeof payload === 'string' ||
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string'
    ) {
      throw new UnauthorizedError('Invalid access token', 'INVALID_ACCESS_TOKEN');
    }
    return { sub: payload.sub, email: payload.email };
  }
}
