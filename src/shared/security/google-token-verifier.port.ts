export interface GoogleTokenPayload {
  sub: string;
  email: string;
  emailVerified: boolean;
  firstName: string;
  lastName: string;
  avatar: string | null;
}

/**
 * Port for verifying Google ID tokens.
 * Implemented by infrastructure using google-auth-library.
 */
export interface GoogleTokenVerifier {
  verify(idToken: string): Promise<GoogleTokenPayload>;
}
