import type { Express } from 'express';
import request from 'supertest';

import { createApp } from '../../src/app/app.js';
import { buildContainer } from '../../src/app/container.js';

export const VALID_PASSWORD = 'Sup3rSecret!Pass';

let emailCounter = 0;

export function uniqueEmail(prefix = 'user'): string {
  emailCounter += 1;
  return `${prefix}.${emailCounter}.${Date.now()}@autivo.test`;
}

export function buildTestApp(): Express {
  return createApp(buildContainer());
}

export interface RegisteredUser {
  userId: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  accessToken: string;
  refreshToken: string;
}

export async function registerUser(
  app: Express,
  overrides: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    preferences: { language?: 'en' | 'fr' | 'ar'; distanceUnit?: 'km' | 'mi'; currency?: 'TND' | 'EUR' | 'USD' };
  }> = {},
): Promise<RegisteredUser> {
  const payload = {
    firstName: overrides.firstName ?? 'Jane',
    lastName: overrides.lastName ?? 'Doe',
    email: overrides.email ?? uniqueEmail(),
    password: overrides.password ?? VALID_PASSWORD,
    ...(overrides.preferences ? { preferences: overrides.preferences } : {}),
  };

  const response = await request(app).post('/api/v1/auth/register').send(payload);
  if (response.status !== 201) {
    throw new Error(`registerUser helper failed: ${JSON.stringify(response.body)}`);
  }

  return {
    userId: response.body.data.user.id,
    email: payload.email,
    password: payload.password,
    firstName: payload.firstName,
    lastName: payload.lastName,
    accessToken: response.body.data.tokens.accessToken,
    refreshToken: response.body.data.tokens.refreshToken,
  };
}
