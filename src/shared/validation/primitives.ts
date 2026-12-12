import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, 'Email must be at least 5 characters long')
  .max(254, 'Email must be at most 254 characters long')
  .email('Please provide a valid email address');

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export function personNameSchema(label: string) {
  return z
    .string()
    .trim()
    .min(2, `${label} must be at least 2 characters long`)
    .max(40, `${label} must be at most 40 characters long`)
    .regex(/^[\p{L}][\p{L}\p{M}'’. -]*$/u, `${label} contains invalid characters`);
}
