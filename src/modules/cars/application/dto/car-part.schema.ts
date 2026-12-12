import { z } from 'zod';

import { PART_STATUS_VALUES, VALID_PART_IDS } from '../../domain/value-objects/part-status.vo.js';

export const upsertCarPartSchema = z.object({
  status: z.enum(PART_STATUS_VALUES, {
    message: `Status must be one of: ${PART_STATUS_VALUES.join(', ')}`,
  }),
  replacedAt: z
    .string()
    .optional()
    .nullable()
    .describe('ISO date string of when the part was replaced'),
  mileageAtReplacement: z
    .number()
    .min(0, 'Mileage must be non-negative')
    .optional()
    .nullable()
    .describe('Odometer reading at replacement'),
  notes: z
    .string()
    .max(500, 'Notes must be at most 500 characters')
    .optional()
    .nullable(),
});

export const carPartIdParamSchema = z.object({
  carId: z.string().min(1, 'Car ID is required'),
  partId: z.enum(VALID_PART_IDS as unknown as [string, ...string[]], {
    message: `Part ID must be one of: ${VALID_PART_IDS.join(', ')}`,
  }),
});

export type UpsertCarPartInput = z.infer<typeof upsertCarPartSchema>;
