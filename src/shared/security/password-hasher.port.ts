/**
 * Port (contract) for password hashing.
 * Implemented in infrastructure/security — domain and application layers
 * depend on this interface only, never on argon2 directly.
 */
export interface PasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(plainPassword: string, passwordHash: string): Promise<boolean>;
}
