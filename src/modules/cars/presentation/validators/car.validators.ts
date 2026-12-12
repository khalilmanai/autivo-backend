import { createCarSchema, updateCarSchema } from '../../application/dto/car-create.schema.js';

export { createCarSchema, updateCarSchema };

import type { z } from 'zod';

export type CreateCarBody = z.infer<typeof createCarSchema>;
export type UpdateCarBody = z.infer<typeof updateCarSchema>;
