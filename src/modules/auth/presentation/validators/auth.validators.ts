import { z } from 'zod';

import { emailSchema, personNameSchema, strongPasswordSchema } from '../../../../shared/validation/primitives.js';
import { userPreferencesSchema } from '../../../users/application/dto/user-preferences.schema.js';

export const registerSchema = z.object({
  firstName: personNameSchema('First name'),
  lastName: personNameSchema('Last name'),
  email: emailSchema,
  password: strongPasswordSchema,
  preferences: userPreferencesSchema.optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128, 'Password must be at most 128 characters long'),
});

export const refreshSchema = z.object({
  refreshToken: z
    .string()
    .min(20, 'A valid refresh token is required')
    .max(4096, 'A valid refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z
    .string()
    .min(20, 'A valid refresh token is required')
    .max(4096, 'A valid refresh token is required')
    .optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'A valid reset token is required').max(256, 'A valid reset token is required'),
  password: strongPasswordSchema,
});

export const googleSignInSchema = z.object({
  idToken: z.string().min(20, 'A valid Google ID token is required').max(4096, 'A valid Google ID token is required'),
  preferences: userPreferencesSchema.optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type GoogleSignInInput = z.infer<typeof googleSignInSchema>;
