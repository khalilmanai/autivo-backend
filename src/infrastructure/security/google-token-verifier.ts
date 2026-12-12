import { OAuth2Client } from 'google-auth-library';

import { UnauthorizedError } from '../../shared/errors/index.js';
import type {
  GoogleTokenPayload,
  GoogleTokenVerifier,
} from '../../shared/security/google-token-verifier.port.js';

export class GoogleTokenVerifierImpl implements GoogleTokenVerifier {
  private readonly client: OAuth2Client;

  constructor(clientId: string) {
    this.client = new OAuth2Client(clientId);
  }

  async verify(idToken: string): Promise<GoogleTokenPayload> {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.client._clientId ?? undefined,
      });

      const payload = ticket.getPayload();
      if (!payload) {
        throw new UnauthorizedError('Invalid Google token', 'INVALID_GOOGLE_TOKEN');
      }

      if (!payload.email) {
        throw new UnauthorizedError('Google account has no email', 'GOOGLE_NO_EMAIL');
      }

      return {
        sub: payload.sub,
        email: payload.email,
        emailVerified: payload.email_verified ?? false,
        firstName: payload.given_name ?? '',
        lastName: payload.family_name ?? '',
        avatar: payload.picture ?? null,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired Google token', 'INVALID_GOOGLE_TOKEN');
    }
  }
}
