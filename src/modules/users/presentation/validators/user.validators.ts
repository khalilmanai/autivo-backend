import { z } from 'zod';

import { emailSchema, personNameSchema, strongPasswordSchema } from '../../../../shared/validation/primitives.js';
import { userPreferencesSchema } from '../../application/dto/user-preferences.schema.js';

export const updateProfileSchema = z.object({
  firstName: personNameSchema('First name').optional(),
  lastName: personNameSchema('Last name').optional(),
  avatar: z.string().max(512, 'Avatar must be at most 512 characters long').nullable().optional(),
});

export const updatePreferencesSchema = z.object({
  preferences: userPreferencesSchema,
});

export const changeEmailSchema = z.object({
  newEmail: emailSchema,
  currentPassword: z.string().min(1, 'Password is required').max(128, 'Password must be at most 128 characters long'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password is required').max(128, 'Password must be at most 128 characters long'),
  newPassword: strongPasswordSchema,
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
export type ChangeEmailInput = z.infer<typeof changeEmailSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
