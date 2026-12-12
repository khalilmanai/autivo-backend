import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { ValidationError } from '../errors/index.js';

interface ValidationSchemas {
  body?: ZodType<unknown>;
  query?: ZodType<unknown>;
  params?: ZodType<unknown>;
}

/**
 * Validates and normalizes request parts with Zod.
 * Parsed (transformed) data replaces the original value, so controllers
 * always work with clean, typed input.
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    try {
      for (const key of ['body', 'query', 'params'] as const) {
        const schema = schemas[key];
        if (!schema) continue;

        const result = schema.safeParse(req[key]);
        if (!result.success) {
          throw new ValidationError(
            'The submitted data is invalid',
            result.error.issues.map((issue) => ({
              field: issue.path.length > 0 ? issue.path.join('.') : key,
              message: issue.message,
            })),
          );
        }

        Object.assign(req as unknown as Record<string, unknown>, { [key]: result.data });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
