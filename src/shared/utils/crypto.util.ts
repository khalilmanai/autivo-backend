import { createHash, randomBytes } from 'node:crypto';

/** Cryptographically strong opaque token (URL-safe). */
export function generateOpaqueToken(byteLength = 48): string {
  return randomBytes(byteLength).toString('base64url');
}

/** Deterministic SHA-256 hex digest — used to store token hashes, never raw tokens. */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}
