import type { Request, Response } from 'express';

import type { ChangeEmailUseCase } from '../../application/use-cases/change-email.use-case.js';
import type { ChangePasswordUseCase } from '../../application/use-cases/change-password.use-case.js';
import type { GetUserProfileUseCase } from '../../application/use-cases/get-user-profile.use-case.js';
import type { UpdateUserPreferencesUseCase } from '../../application/use-cases/update-user-preferences.use-case.js';
import type { UpdateUserProfileUseCase } from '../../application/use-cases/update-user-profile.use-case.js';
import type { UserPreferencesPatch } from '../../domain/value-objects/user-preferences.vo.js';
import { UnauthorizedError, ValidationError } from '../../../../shared/errors/index.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';
import {
  deleteLocalMedia,
  publicMediaPath,
} from '../../../../shared/storage/local-media.storage.js';

interface UserControllerDeps {
  getUserProfileUseCase: GetUserProfileUseCase;
  updateUserProfileUseCase: UpdateUserProfileUseCase;
  updateUserPreferencesUseCase: UpdateUserPreferencesUseCase;
  changeEmailUseCase: ChangeEmailUseCase;
  changePasswordUseCase: ChangePasswordUseCase;
}

/**
 * Thin HTTP adapter for the Users module.
 * Translates requests into use-case commands and wraps results in the standard envelope.
 */
export class UserController {
  constructor(private readonly deps: UserControllerDeps) {}

  getProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const user = await this.deps.getUserProfileUseCase.execute(userId);
    sendSuccess(res, { user });
  };

  updateProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const { firstName, lastName, avatar } = req.body as {
      firstName?: string;
      lastName?: string;
      avatar?: string | null;
    };
    const user = await this.deps.updateUserProfileUseCase.execute({
      userId,
      firstName,
      lastName,
      avatar,
    });
    sendSuccess(res, { user });
  };

  updatePreferences = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const { preferences } = req.body as { preferences: UserPreferencesPatch };
    const user = await this.deps.updateUserPreferencesUseCase.execute({
      userId,
      preferences,
    });
    sendSuccess(res, { user });
  };

  changeEmail = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const { newEmail, currentPassword } = req.body as {
      newEmail: string;
      currentPassword: string;
    };
    const user = await this.deps.changeEmailUseCase.execute({
      userId,
      newEmail,
      currentPassword,
    });
    sendSuccess(res, { user });
  };

  uploadAvatar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    if (!req.file) {
      throw new ValidationError('Avatar image is required', [
        { field: 'avatar', message: 'Attach an image using the "avatar" field' },
      ]);
    }

    const current = await this.deps.getUserProfileUseCase.execute(userId);
    const avatarPath = publicMediaPath('avatars', req.file.filename);
    const user = await this.deps.updateUserProfileUseCase.execute({
      userId,
      avatar: avatarPath,
    });

    await deleteLocalMedia(current.avatar);
    sendSuccess(res, { user });
  };

  removeAvatar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const current = await this.deps.getUserProfileUseCase.execute(userId);
    const user = await this.deps.updateUserProfileUseCase.execute({
      userId,
      avatar: null,
    });

    await deleteLocalMedia(current.avatar);
    sendSuccess(res, { user });
  };

  changePassword = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    await this.deps.changePasswordUseCase.execute({
      userId,
      currentPassword,
      newPassword,
    });
    sendSuccess(res, { message: 'Password changed successfully. Please sign in again.' });
  };

  private requireUserId(req: Request): string {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    return userId;
  }
}
