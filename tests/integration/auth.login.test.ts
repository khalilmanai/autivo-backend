import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';

import { UserModel } from '../../src/modules/users/infrastructure/models/user.model.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/integration.db.js';
import { buildTestApp, registerUser, uniqueEmail, VALID_PASSWORD } from './helpers.js';

describe('POST /api/v1/auth/login', () => {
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

  it('logs in with valid credentials and returns tokens + profile', async () => {
    const user = await registerUser(app);

    const response = await request(app).post('/api/v1/auth/login').send({
      email: user.email.toUpperCase(), // case-insensitive by normalization
      password: VALID_PASSWORD,
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe(user.email);
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.body.data.tokens.tokenType).toBe('Bearer');
    expect(response.body.data.tokens.refreshToken).not.toBe(user.refreshToken); // fresh session
  });

  it('rejects a wrong password with a generic error', async () => {
    const user = await registerUser(app);

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'Wr0ng!Password' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('gives the SAME generic error for unknown emails (anti-enumeration)', async () => {
    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail('known'), password: 'Whatever!123x' });

    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail('ghost'), password: 'Whatever!123x' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('treats deactivated accounts as invalid credentials', async () => {
    const user = await registerUser(app);
    await UserModel.updateOne({ _id: user.userId }, { isActive: false });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: VALID_PASSWORD });

    // Generic on purpose — never reveal that the account exists but is disabled
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('validates the payload shape (422)', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ email: 'a@b.co' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
