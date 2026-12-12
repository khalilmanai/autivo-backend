import { describe, expect, it } from 'vitest';

import { ArgonPasswordHasher } from '../../src/infrastructure/security/argon-password-hasher.js';

const PLAINTEXT = 'Sup3rSecret!Pass';

describe('ArgonPasswordHasher', () => {
  const hasher = new ArgonPasswordHasher();

  it('produces an argon2id hash that never contains the plaintext', async () => {
    const hash = await hasher.hash(PLAINTEXT);
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain(PLAINTEXT);
  });

  it('verifies the correct password and rejects wrong ones', async () => {
    const hash = await hasher.hash(PLAINTEXT);
    expect(await hasher.verify(PLAINTEXT, hash)).toBe(true);
    expect(await hasher.verify('wrong-password', hash)).toBe(false);
  });

  it('generates a unique salted hash for identical passwords', async () => {
    const first = await hasher.hash(PLAINTEXT);
    const second = await hasher.hash(PLAINTEXT);
    expect(first).not.toBe(second); // different salts
  });

  it('treats malformed stored hashes as failed verification', async () => {
    expect(await hasher.verify(PLAINTEXT, 'not-a-real-hash')).toBe(false);
  });
});
