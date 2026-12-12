import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';

import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/integration.db.js';
import { buildTestApp, registerUser, uniqueEmail, VALID_PASSWORD } from './helpers.js';

/**
 * In development/test the raw reset token is surfaced through the logger's
 * dev sink (in production this hook will be replaced by the email service).
 * Tests capture console.log to extract it — the API response itself stays generic.
 */
async function issueResetTokenAndGetIt(app: Express, email: string): Promise<string> {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

  try {
    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.message).toContain('If an account with that email exists');
  } finally {
    const captured = spy.mock.calls.map((call) => call.map(String).join(' ')).join('\n');
    spy.mockRestore();
    return captured;
  }
}

function extractResetToken(logOutput: string): string {
  const match = /"token":"([^"]+)"/.exec(logOutput);
  if (!match) throw new Error(`Reset token not found in dev log output:\n${logOutput}`);
  return match[1];
}

describe('password reset flow', () => {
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

  it('forgot-password responds identically for known and unknown emails', async () => {
    const user = await registerUser(app);

    const known = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: user.email });
    const unknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: uniqueEmail('ghost') });

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body); // zero enumeration signal
  });

  it('resets the password end-to-end and invalidates old credentials/sessions', async () => {
    const user = await registerUser(app);

    // Establish a second session so we can prove reset revokes refresh tokens
    const loginBefore = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: VALID_PASSWORD });
    const oldRefreshToken = loginBefore.body.data.tokens.refreshToken as string;
    const oldPassword = VALID_PASSWORD;
    const newPassword = 'Br4ndNew!Secret99';

    const logOutput = await issueResetTokenAndGetIt(app, user.email);
    const token = extractResetToken(logOutput);

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: newPassword });
    expect(reset.status).toBe(200);
    expect(reset.body.success).toBe(true);

    // Old password no longer accepted
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: oldPassword });
    expect(oldLogin.status).toBe(401);

    // New password works
    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: newPassword });
    expect(newLogin.status).toBe(200);

    // Pre-reset refresh session was revoked
    const staleRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefreshToken });
    expect(staleRefresh.status).toBe(401);
  });

  it('rejects reusing the same reset token (single-use tokens)', async () => {
    const user = await registerUser(app);
    const logOutput = await issueResetTokenAndGetIt(app, user.email);
    const token = extractResetToken(logOutput);

    const first = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'First!Reset123' });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'Second!Reset456' });
    expect(second.status).toBe(401);
    expect(second.body.error.code).toBe('INVALID_PASSWORD_RESET_TOKEN');
  });

  it('rejects unknown reset tokens', async () => {
    const response = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'definitely-not-a-real-token-abc', password: 'Whatever!123x' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_PASSWORD_RESET_TOKEN');
  });

  it('enforces the strong-password policy on reset too (422)', async () => {
    const user = await registerUser(app);
    const logOutput = await issueResetTokenAndGetIt(app, user.email);
    const token = extractResetToken(logOutput);

    const response = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'weak' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
