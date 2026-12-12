import { z } from 'zod';

import { CAR_STATUS_VALUES, FUEL_TYPE_VALUES } from '../../domain/value-objects/car.enums.js';

const identificationSchema = z.object({
  method: z.enum(['VIN', 'MANUAL']),
  provider: z.string().nullable().optional(),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW', 'USER_PROVIDED']),
  confirmedByUser: z.boolean().optional().default(true),
  confirmedAt: z.string().datetime().nullable().optional(),
}).optional();

export const createCarSchema = z.object({
  make: z.string().trim().min(1, 'Make is required').max(50, 'Make must be at most 50 characters'),
  model: z.string().trim().min(1, 'Model is required').max(50, 'Model must be at most 50 characters'),
  year: z.number().int().min(1900, 'Year must be at least 1900').max(2099, 'Year must be at most 2099'),
  fuelType: z.enum(FUEL_TYPE_VALUES, { message: `Fuel type must be one of: ${FUEL_TYPE_VALUES.join(', ')}` }),
  transmission: z.string().trim().min(1, 'Transmission is required').max(30, 'Transmission must be at most 30 characters'),
  mileage: z.number().min(0, 'Mileage must be non-negative'),
  color: z.string().trim().min(1, 'Color is required').max(30, 'Color must be at most 30 characters'),
  colorName: z.string().trim().min(1, 'Color name is required').max(50, 'Color name must be at most 50 characters'),
  vin: z.string().trim().max(17, 'VIN must be at most 17 characters').optional().default(''),
  licensePlate: z.string().trim().min(1, 'License plate is required').max(20, 'License plate must be at most 20 characters'),
  engine: z.string().trim().min(1, 'Engine is required').max(100, 'Engine must be at most 100 characters'),
  status: z.enum(CAR_STATUS_VALUES).optional().default('active'),
  image: z.string().max(512, 'Image must be at most 512 characters').nullable().optional(),
  serviceInterval: z.number().min(0, 'Service interval must be non-negative').optional().default(10000),
  identification: identificationSchema,
});

export const updateCarSchema = z.object({
  make: z.string().trim().min(1).max(50).optional(),
  model: z.string().trim().min(1).max(50).optional(),
  year: z.number().int().min(1900).max(2099).optional(),
  fuelType: z.enum(FUEL_TYPE_VALUES).optional(),
  transmission: z.string().trim().min(1).max(30).optional(),
  mileage: z.number().min(0).optional(),
  color: z.string().trim().min(1).max(30).optional(),
  colorName: z.string().trim().min(1).max(50).optional(),
  vin: z.string().trim().max(17).optional(),
  licensePlate: z.string().trim().min(1).max(20).optional(),
  engine: z.string().trim().min(1).max(100).optional(),
  status: z.enum(CAR_STATUS_VALUES).optional(),
  image: z.string().max(512).nullable().optional(),
  serviceInterval: z.number().min(0).optional(),
  identification: identificationSchema,
});

export type CreateCarInput = z.infer<typeof createCarSchema>;
export type UpdateCarInput = z.infer<typeof updateCarSchema>;
