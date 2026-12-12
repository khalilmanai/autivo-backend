import { describe, expect, it } from 'vitest';

import { AuthTokenIssuer } from '../../src/modules/auth/application/services/auth-token-issuer.service.js';
import type {
  CreateRefreshTokenSessionData,
  RefreshTokenRepository,
  RefreshTokenSession,
} from '../../src/modules/auth/domain/repositories/refresh-token.repository.js';
import type {
  AccessTokenClaims,
  AccessTokenService,
} from '../../src/modules/auth/domain/services/token-service.port.js';
import type {
  IssuedRefreshToken,
  RefreshTokenService,
} from '../../src/modules/auth/domain/services/token-service.port.js';
import { sha256Hex } from '../../src/shared/utils/crypto.util.js';

class FakeAccessTokenService implements AccessTokenService {
  readonly signed: AccessTokenClaims[] = [];

  async sign(claims: AccessTokenClaims): Promise<string> {
    this.signed.push(claims);
    return `access-token-for-${claims.sub}`;
  }

  async verify(token: string): Promise<AccessTokenClaims> {
    const sub = token.replace('access-token-for-', '');
    return { sub, email: 'test@autivo.test' };
  }
}

class FakeRefreshTokenService implements RefreshTokenService {
  async issue(userId: string): Promise<IssuedRefreshToken> {
    return {
      token: `raw-refresh-token-${userId}-${Math.random().toString(36).slice(2)}`,
      jti: `jti-${Math.random().toString(36).slice(2)}`,
      expiresAt: new Date(Date.now() + 60_000),
    };
  }

  async verify(token: string): Promise<{ sub: string; jti: string; exp: number }> {
    return { sub: token, jti: 'jti', exp: Math.floor(Date.now() / 1000) + 60 };
  }
}

class InMemoryRefreshTokenRepository implements RefreshTokenRepository {
  sessions: RefreshTokenSession[] = [];
  private nextId = 0;

  async create(data: CreateRefreshTokenSessionData): Promise<RefreshTokenSession> {
    const session: RefreshTokenSession = {
      id: `session-${this.nextId++}`,
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.sessions.push(session);
    return session;
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenSession | null> {
    return this.sessions.find((session) => session.tokenHash === tokenHash) ?? null;
  }

  async revokeById(id: string): Promise<void> {
    for (const session of this.sessions) {
      if (session.id === id) session.revokedAt = new Date();
    }
  }

  async revokeAllForUser(userId: string, exceptId?: string): Promise<void> {
    for (const session of this.sessions) {
      if (session.userId === userId && session.id !== exceptId) {
        session.revokedAt = new Date();
      }
    }
  }
}

describe('AuthTokenIssuer', () => {
  it('issues a bearer pair and persists only the HASH of the refresh token', async () => {
    const accessTokenService = new FakeAccessTokenService();
    const refreshTokenService = new FakeRefreshTokenService();
    const repository = new InMemoryRefreshTokenRepository();

    const issuer = new AuthTokenIssuer({
      accessTokenService,
      refreshTokenService,
      refreshTokenRepository: repository,
      accessTokenTtlSeconds: 900,
    });

    const tokens = await issuer.issue('user-1', 'user-1@autivo.test');

    expect(tokens.tokenType).toBe('Bearer');
    expect(tokens.accessTokenExpiresIn).toBe(900);
    expect(tokens.refreshTokenExpiresAt).toBeTypeOf('string');

    expect(repository.sessions).toHaveLength(1);
    const stored = repository.sessions[0];
    expect(stored.userId).toBe('user-1');
    expect(stored.tokenHash).not.toContain(tokens.refreshToken); // raw token never persisted
    expect(stored.tokenHash).toBe(sha256Hex(tokens.refreshToken)); // ...only its hash
    expect(stored.revokedAt).toBeNull();

    // Access token carries the correct identity claims
    expect(accessTokenService.signed[0]).toEqual({ sub: 'user-1', email: 'user-1@autivo.test' });
  });
});
