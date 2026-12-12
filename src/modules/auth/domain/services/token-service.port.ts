export interface AccessTokenClaims {
  sub: string;
  email: string;
}

/**
 * Port for short-lived access tokens (implemented with JWT in
 * infrastructure/security). Domain/application code never touches jsonwebtoken.
 */
export interface AccessTokenService {
  sign(claims: AccessTokenClaims): Promise<string>;
  verify(token: string): Promise<AccessTokenClaims>;
}

export interface IssuedRefreshToken {
  token: string;
  jti: string;
  expiresAt: Date;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  exp: number;
}

/** Port for refresh tokens — implemented as signed JWTs carrying a jti. */
export interface RefreshTokenService {
  issue(userId: string): Promise<IssuedRefreshToken>;
  verify(token: string): Promise<RefreshTokenPayload>;
}
