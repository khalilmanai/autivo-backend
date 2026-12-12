export interface RefreshTokenSession {
  id: string;
  userId: string;
  /** SHA-256 hash of the issued refresh token — raw tokens are never stored. */
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface CreateRefreshTokenSessionData {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface RefreshTokenRepository {
  create(data: CreateRefreshTokenSessionData): Promise<RefreshTokenSession>;
  findByTokenHash(tokenHash: string): Promise<RefreshTokenSession | null>;
  revokeById(id: string): Promise<void>;
  revokeAllForUser(userId: string, exceptId?: string): Promise<void>;
}
