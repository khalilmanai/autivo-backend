import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';

import { RefreshTokenModel } from '../../src/modules/auth/infrastructure/models/refresh-token.model.js';
import { JWT_AUDIENCE, JWT_ISSUER } from '../../src/infrastructure/security/jwt-access-token.service.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/integration.db.js';
import { buildTestApp, registerUser } from './helpers.js';

describe('POST /api/v1/auth/refresh + /logout', () => {
  let app: Express;

  beforeAll(async () => {
    await connectTestDatabase();
    app = buildTestApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('rotates tokens: old refresh token becomes unusable, new one works', async () => {
    const user = await registerUser(app);

    const first = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken });
    expect(first.status).toBe(200);

    const rotated = first.body.data.tokens;
    expect(rotated.refreshToken).not.toBe(user.refreshToken);

    // Old token is revoked → presenting it again is REUSE (revokes everything)
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('REFRESH_TOKEN_REUSE_DETECTED');

    // The rotation invalidated the newer token too (defensive revoke-all)
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotated.refreshToken });
    expect(afterReuse.status).toBe(401);
  });

  it('rejects a well-formed but never-issued refresh token', async () => {
    const ghost = jwt.sign({ jti: 'ghost-jti' }, process.env.JWT_REFRESH_SECRET as string, {
      algorithm: 'HS256',
      subject: 'some-user',
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER,
      expiresIn: 60 * 60 * 24,
    });

    const response = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: ghost });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rejects tampered/garbage refresh tokens', async () => {
    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'totally-not-a-jwt-token-123456' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rejects sessions whose stored expiry passed even while the JWT is still valid', async () => {
    const user = await registerUser(app);
    await RefreshTokenModel.updateOne(
      { userId: user.userId },
      { expiresAt: new Date(Date.now() - 5_000) },
    );

    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('validates the payload shape (422)', async () => {
    const response = await request(app).post('/api/v1/auth/refresh').send({});

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logout revokes the session; further refresh attempts fail; logout is idempotent', async () => {
    const user = await registerUser(app);

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: user.refreshToken });
    expect(logout.status).toBe(200);
    expect(logout.body.success).toBe(true);

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken });
    expect(refreshAfterLogout.status).toBe(401);

    const secondLogout = await request(app).post('/api/v1/auth/logout').send({});
    expect(secondLogout.status).toBe(200);
  });
});
