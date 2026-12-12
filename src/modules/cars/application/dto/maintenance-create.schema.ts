import { z } from 'zod';

import { MAINTENANCE_TYPE_VALUES } from '../../domain/value-objects/maintenance.enums.js';

export const createMaintenanceSchema = z.object({
  type: z.enum(MAINTENANCE_TYPE_VALUES as unknown as [string, ...string[]], {
    message: `Type must be one of: ${MAINTENANCE_TYPE_VALUES.join(', ')}`,
  }),
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be at most 200 characters'),
  cost: z.number().min(0, 'Cost must be non-negative'),
  mileage: z.number().min(0).nullable().optional(),
  // Coerced so an unparseable date is rejected here with a 422 instead of
  // reaching Mongoose as `Invalid Date` and surfacing as a 500 CastError.
  date: z.coerce.date().optional().describe('ISO date string; defaults to now'),
  garage: z.string().trim().max(100).nullable().optional(),
  category: z.string().trim().max(50).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  parts: z.array(z.string()).optional().describe('Array of part zone IDs'),
  nextServiceMileage: z.number().min(0).nullable().optional(),
});

export const updateMaintenanceSchema = z.object({
  type: z.enum(MAINTENANCE_TYPE_VALUES as unknown as [string, ...string[]]).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  cost: z.number().min(0).optional(),
  mileage: z.number().min(0).nullable().optional(),
  date: z.coerce.date().optional(),
  garage: z.string().trim().max(100).nullable().optional(),
  category: z.string().trim().max(50).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  parts: z.array(z.string()).optional(),
  nextServiceMileage: z.number().min(0).nullable().optional(),
});

export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>;
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>;
