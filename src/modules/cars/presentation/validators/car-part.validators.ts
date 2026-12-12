import { upsertCarPartSchema, carPartIdParamSchema } from '../../application/dto/car-part.schema.js';

export { upsertCarPartSchema, carPartIdParamSchema };

import type { z } from 'zod';

export type UpsertCarPartBody = z.infer<typeof upsertCarPartSchema>;
