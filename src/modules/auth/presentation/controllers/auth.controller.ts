import type { Request, Response } from 'express';

import type { GetUserProfileUseCase } from '../../../users/application/use-cases/get-user-profile.use-case.js';
import type { ForgotPasswordCommand, LoginCommand, LogoutCommand, RefreshCommand, RegisterCommand, ResetPasswordCommand } from '../../application/dto/auth.dto.js';
import type { ForgotPasswordUseCase } from '../../application/use-cases/forgot-password.use-case.js';
import type { GoogleSignInUseCase } from '../../application/use-cases/google-sign-in.use-case.js';
import type { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import type { LogoutUseCase } from '../../application/use-cases/logout.use-case.js';
import type { RefreshTokensUseCase } from '../../application/use-cases/refresh.use-case.js';
import type { RegisterUseCase } from '../../application/use-cases/register.use-case.js';
import type { ResetPasswordUseCase } from '../../application/use-cases/reset-password.use-case.js';
import { ForbiddenError, UnauthorizedError } from '../../../../shared/errors/index.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';

interface AuthControllerDeps {
  registerUseCase: RegisterUseCase;
  loginUseCase: LoginUseCase;
  getUserProfileUseCase: GetUserProfileUseCase;
  refreshTokensUseCase: RefreshTokensUseCase;
  logoutUseCase: LogoutUseCase;
  forgotPasswordUseCase: ForgotPasswordUseCase;
  resetPasswordUseCase: ResetPasswordUseCase;
  googleSignInUseCase: GoogleSignInUseCase | null;
}

/**
 * Thin HTTP adapter: translate requests into use-case calls and wrap
 * results in the standard response envelope. No business logic lives here.
 */
export class AuthController {
  constructor(private readonly deps: AuthControllerDeps) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.deps.registerUseCase.execute(req.body as RegisterCommand);
    sendSuccess(res, result, 201);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.deps.loginUseCase.execute(req.body as LoginCommand);
    sendSuccess(res, result);
  };

  me = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const user = await this.deps.getUserProfileUseCase.execute(userId);
    sendSuccess(res, { user });
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const tokens = await this.deps.refreshTokensUseCase.execute(req.body as RefreshCommand);
    sendSuccess(res, { tokens });
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    await this.deps.logoutUseCase.execute(req.body as LogoutCommand);
    sendSuccess(res, { message: 'Logged out successfully' });
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    await this.deps.forgotPasswordUseCase.execute(req.body as ForgotPasswordCommand);
    // Deliberately identical for known and unknown emails.
    sendSuccess(res, {
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    await this.deps.resetPasswordUseCase.execute(req.body as ResetPasswordCommand);
    sendSuccess(res, {
      message: 'Your password has been reset successfully. Please sign in with your new password.',
    });
  };

  googleSignIn = async (req: Request, res: Response): Promise<void> => {
    if (!this.deps.googleSignInUseCase) {
      throw new ForbiddenError(
        'Google sign-in is not configured. Set GOOGLE_CLIENT_ID to enable it.',
        'GOOGLE_SIGN_IN_DISABLED',
      );
    }
    const { idToken, preferences } = req.body as { idToken: string; preferences?: import('../../../users/application/dto/user-preferences.schema.js').UserPreferencesInput };
    const result = await this.deps.googleSignInUseCase.execute({ idToken }, preferences);
    sendSuccess(res, result);
  };
}
