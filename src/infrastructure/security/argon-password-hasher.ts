import argon2 from 'argon2';

import { env } from '../../config/env.js';
import type { PasswordHasher } from '../../shared/security/password-hasher.port.js';

/** Argon2id implementation of the PasswordHasher port (OWASP-recommended params). */
export class ArgonPasswordHasher implements PasswordHasher {
  async hash(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, {
      type: argon2.argon2id,
      memoryCost: env.argon2.memoryCost,
      timeCost: env.argon2.timeCost,
      parallelism: env.argon2.parallelism,
    });
  }

  async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash, plainPassword);
    } catch {
      // Malformed/corrupted stored hash — treat as a failed verification.
      return false;
    }
  }
}
