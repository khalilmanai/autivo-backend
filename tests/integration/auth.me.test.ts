import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';

import { UserModel } from '../../src/modules/users/infrastructure/models/user.model.js';
import { JWT_AUDIENCE, JWT_ISSUER } from '../../src/infrastructure/security/jwt-access-token.service.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/integration.db.js';
import { buildTestApp, registerUser } from './helpers.js';

describe('GET /api/v1/auth/me', () => {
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

  it('returns the authenticated profile for a valid access token', async () => {
    const user = await registerUser(app);

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    const profile = response.body.data.user;
    expect(profile.id).toBe(user.userId);
    expect(profile.email).toBe(user.email);
    expect(profile.preferences).toEqual({ language: 'en', distanceUnit: 'km', currency: 'TND' });

    // No sensitive material in the response
    expect(response.text).not.toContain('argon2');
    expect(profile).not.toHaveProperty('passwordHash');
    expect(response.body.data.user.createdAt).toBeTypeOf('string');
  });

  it('rejects requests without a token (401 AUTHENTICATION_REQUIRED)', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('rejects invalid/garbage tokens (401 INVALID_ACCESS_TOKEN)', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer this.is.not.a.jwt');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_ACCESS_TOKEN');
  });

  it('rejects tokens signed with the wrong secret', async () => {
    const forged = jwt.sign({ email: 'x@y.co' }, 'a-completely-different-secret-value-32ch!', {
      algorithm: 'HS256',
      subject: 'someone',
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER,
      expiresIn: 900,
    });

    const response = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${forged}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_ACCESS_TOKEN');
  });

  it('rejects expired tokens (401 ACCESS_TOKEN_EXPIRED)', async () => {
    const user = await registerUser(app);

    const expiredToken = jwt.sign({ email: user.email }, process.env.JWT_ACCESS_SECRET as string, {
      algorithm: 'HS256',
      subject: user.userId,
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER,
      expiresIn: -10, // already expired at signing time
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('ACCESS_TOKEN_EXPIRED');
  });

  it('rejects deactivated accounts even with a valid token (403 ACCOUNT_INACTIVE)', async () => {
    const user = await registerUser(app);
    await UserModel.updateOne({ _id: user.userId }, { isActive: false });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});
