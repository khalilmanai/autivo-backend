import { describe, expect, it } from 'vitest';

import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '../../src/modules/auth/presentation/validators/auth.validators.js';
import { VALID_PASSWORD } from '../integration/helpers.js';

describe('auth validators', () => {
  describe('registerSchema', () => {
    const validBody = {
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'Jane.Doe@Example.COM',
      password: VALID_PASSWORD,
    };

    it('accepts a valid payload and normalizes the email', () => {
      const result = registerSchema.parse(validBody);
      expect(result.email).toBe('jane.doe@example.com');
    });

    it('rejects weak passwords with helpful messages', () => {
      const result = registerSchema.safeParse({ ...validBody, password: 'alllowercase1!' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.message.includes('uppercase'))).toBe(true);
      }
    });

    it('rejects short passwords', () => {
      const result = registerSchema.safeParse({ ...validBody, password: 'Aa1!x' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.message.includes('at least 8'))).toBe(true);
      }
    });

    it('rejects invalid emails and missing names', () => {
      expect(registerSchema.safeParse({ ...validBody, email: 'nope' }).success).toBe(false);
      expect(
        registerSchema.safeParse({ ...validBody, firstName: '' }).success,
      ).toBe(false);
    });

    it('accepts optional preferences and rejects unknown values', () => {
      expect(
        registerSchema.parse({ ...validBody, preferences: { language: 'ar', currency: 'EUR' } })
          .preferences,
      ).toEqual({ language: 'ar', currency: 'EUR' });
      expect(
        registerSchema.safeParse({ ...validBody, preferences: { language: 'es' } }).success,
      ).toBe(false);
    });
  });

  it('loginSchema requires only presence of password (no strength rules)', () => {
    expect(loginSchema.parse({ email: 'a@b.co', password: 'x' }).password).toBe('x');
    expect(loginSchema.safeParse({ email: 'a@b.co' }).success).toBe(false);
  });

  it('refreshSchema requires a token-like string', () => {
    expect(refreshSchema.safeParse({ refreshToken: 'short' }).success).toBe(false);
    expect(refreshSchema.parse({ refreshToken: 'x'.repeat(40) }).refreshToken).toHaveLength(40);
  });

  it('resetPasswordSchema enforces the strong-password policy on reset too', () => {
    expect(
      resetPasswordSchema.safeParse({ token: 'x'.repeat(40), password: 'weak' }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.parse({ token: 'x'.repeat(40), password: VALID_PASSWORD }).password,
    ).toBe(VALID_PASSWORD);
  });

  it('forgotPasswordSchema normalizes the email', () => {
    expect(forgotPasswordSchema.parse({ email: '  A@B.CO  ' }).email).toBe('a@b.co');
  });
});
