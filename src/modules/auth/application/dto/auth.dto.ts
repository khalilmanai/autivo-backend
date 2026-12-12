import type { UserPreferencesInput } from '../../../users/application/dto/user-preferences.schema.js';
import type { UserProfileDto } from '../../../users/application/dto/user-profile.dto.js';

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  accessTokenExpiresIn: number;
  refreshTokenExpiresAt: string;
}

export interface AuthResultDto {
  user: UserProfileDto;
  tokens: AuthTokensDto;
}

// ---- commands (validated at presentation layer) ----

export interface RegisterCommand {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  preferences?: UserPreferencesInput;
}

export interface LoginCommand {
  email: string;
  password: string;
}

export interface RefreshCommand {
  refreshToken: string;
}

export interface LogoutCommand {
  refreshToken?: string;
}

export interface ForgotPasswordCommand {
  email: string;
}

export interface ResetPasswordCommand {
  token: string;
  password: string;
}

export interface GoogleSignInCommand {
  idToken: string;
}
