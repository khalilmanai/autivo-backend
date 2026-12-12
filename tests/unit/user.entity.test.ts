import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/users/domain/entities/user.entity.js';
import { ValidationError } from '../../src/shared/errors/index.js';

const validInput = {
  firstName: '  Jane ',
  lastName: 'Doe',
  email: '  Jane.Doe@Example.COM ',
  passwordHash: '$argon2id$v=19$m=4096,t=1,p=1$c2FsdHNhbHQ$hashvalue1234567890',
};

describe('User entity', () => {
  it('normalizes and trims email on creation', () => {
    const user = User.create(validInput);
    expect(user.email).toBe('jane.doe@example.com');
    expect(user.firstName).toBe('Jane');
  });

  it('generates a unique id per instance', () => {
    const first = User.create(validInput);
    const second = User.create(validInput);
    expect(first.id).not.toBe(second.id);
  });

  it('rejects invalid emails', () => {
    expect(() => User.create({ ...validInput, email: 'not-an-email' })).toThrow(ValidationError);
    expect(() => User.create({ ...validInput, email: '' })).toThrow(ValidationError);
  });

  it('rejects names outside the 2-40 character range', () => {
    expect(() => User.create({ ...validInput, firstName: 'J' })).toThrow(ValidationError);
    expect(() => User.create({ ...validInput, lastName: 'x'.repeat(41) })).toThrow(ValidationError);
  });

  it('defaults preferences to en / km / TND', () => {
    const user = User.create(validInput);
    const prefs = user.preferences.toJSON();
    expect(prefs).toEqual({ language: 'en', distanceUnit: 'km', currency: 'TND' });
  });

  it('accepts explicit valid preferences', () => {
    const user = User.create({
      ...validInput,
      preferences: { language: 'fr', currency: 'EUR' },
    });
    expect(user.preferences.toJSON()).toEqual({
      language: 'fr',
      distanceUnit: 'km',
      currency: 'EUR',
    });
  });

  it('rejects unsupported preference values', () => {
    // Simulates corrupted persisted data bypassing transport validation
    const corrupted = {
      id: 'u-1',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@autivo.test',
      passwordHash: validInput.passwordHash,
      avatar: null,
      isEmailVerified: false,
      isActive: true,
      preferences: { language: 'xx', distanceUnit: 'km', currency: 'TND' },
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(() =>
      User.reconstruct(corrupted as unknown as Parameters<typeof User.reconstruct>[0]),
    ).toThrow(ValidationError);
  });

  it('never exposes the password hash through the public shape', () => {
    const publicData = User.create(validInput).toPublic();
    expect(publicData).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(publicData)).not.toContain('argon2id');
  });

  it('merges preference patches immutably', () => {
    const user = User.create(validInput);
    user.updatePreferences({ currency: 'USD' });
    expect(user.preferences.currency).toBe('USD');
    expect(user.preferences.language).toBe('en'); // untouched fields persist
  });

  it('rotates password hashes only with plausible values', () => {
    const user = User.create(validInput);
    expect(() => user.changePasswordHash('short')).toThrow(ValidationError);
    const nextHash = '$argon2id$v=19$m=4096,t=1,p=1$newnewnew$rotatedhashvalue9876543210';
    user.changePasswordHash(nextHash);
    expect(user.getPasswordHash()).toBe(nextHash);
  });

  it('deactivation flips isActive through behavior, not direct mutation', () => {
    const user = User.create(validInput);
    expect(user.isActive).toBe(true);
    user.deactivate();
    expect(user.isActive).toBe(false);
    user.reactivate();
    expect(user.isActive).toBe(true);
  });
});
