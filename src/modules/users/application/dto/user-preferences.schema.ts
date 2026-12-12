import { z } from 'zod';

import {
  CURRENCY_VALUES,
  DISTANCE_UNIT_VALUES,
  LANGUAGE_VALUES,
} from '../../domain/value-objects/user-preferences.vo.js';

/**
 * Transport schema for preferences. Enum values come from the domain
 * value object, so there is a single source of truth.
 */
export const userPreferencesSchema = z.object({
  language: z.enum(LANGUAGE_VALUES).optional(),
  distanceUnit: z.enum(DISTANCE_UNIT_VALUES).optional(),
  currency: z.enum(CURRENCY_VALUES).optional(),
});

export type UserPreferencesInput = z.infer<typeof userPreferencesSchema>;
