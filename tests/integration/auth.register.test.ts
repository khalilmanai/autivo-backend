import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';

import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/integration.db.js';
import { buildTestApp, registerUser, uniqueEmail, VALID_PASSWORD } from './helpers.js';

describe('POST /api/v1/auth/register', () => {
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

  it('registers a new user successfully', async () => {
    const email = uniqueEmail();

    const response = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Jane',
      lastName: 'Doe',
      email,
      password: VALID_PASSWORD,
      preferences: { language: 'fr', currency: 'EUR' },
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);

    const user = response.body.data.user;
    expect(user.id).toBeTypeOf('string');
    expect(user.email).toBe(email.toLowerCase());
    expect(user.preferences).toEqual({ language: 'fr', distanceUnit: 'km', currency: 'EUR' });
    expect(user.isEmailVerified).toBe(false);
    expect(user.isActive).toBe(true);

    // No password material anywhere in the payload
    expect(response.text).not.toContain('argon2');
    expect(user).not.toHaveProperty('passwordHash');

    const tokens = response.body.data.tokens;
    expect(tokens.accessToken).toBeTypeOf('string');
    expect(tokens.refreshToken).toBeTypeOf('string');
    expect(tokens.tokenType).toBe('Bearer');
    expect(tokens.accessTokenExpiresIn).toBeGreaterThan(0);
  });

  it('rejects duplicate emails regardless of case (409 EMAIL_ALREADY_EXISTS)', async () => {
    const email = uniqueEmail();
    await registerUser(app, { email });

    const response = await request(app).post('/api/v1/auth/register').send({
      firstName: 'John',
      lastName: 'Doe',
      email: email.toUpperCase(),
      password: VALID_PASSWORD,
    });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid registration payloads with field details (422)', async () => {
    const invalidCases: Array<{ name: string; body: Record<string, unknown> }> = [
      { name: 'missing firstName', body: { lastName: 'Doe', email: 'a@b.co', password: VALID_PASSWORD } },
      { name: 'short lastName', body: { firstName: 'Jane', lastName: 'D', email: 'a@b.co', password: VALID_PASSWORD } },
      { name: 'invalid email', body: { firstName: 'Jane', lastName: 'Doe', email: 'not-an-email', password: VALID_PASSWORD } },
      { name: 'weak password', body: { firstName: 'Jane', lastName: 'Doe', email: 'a@b.co', password: 'weakpass' } },
      {
        name: 'unsupported currency',
        body: {
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'a@b.co',
          password: VALID_PASSWORD,
          preferences: { currency: 'GBP' },
        },
      },
    ];

    for (const testCase of invalidCases) {
      const response = await request(app).post('/api/v1/auth/register').send(testCase.body);

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(response.body.error.details)).toBe(true);
      expect(response.body.error.details.length).toBeGreaterThan(0);
    }
  });

  it('returns a structured 400 for malformed JSON bodies', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"firstName": "Jane", ');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('MALFORMED_JSON');
  });
});
