import type { ErrorRequestHandler } from 'express';

import { AppError } from '../errors/index.js';
import { sendError } from '../utils/api-response.util.js';
import { logger } from '../../infrastructure/logging/logger.js';

export const errorHandlerMiddleware: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error(error.message, error);
    }
    return sendError(res, error.statusCode, error.code, error.message, error.details);
  }

  // body-parser surfaces malformed JSON as a SyntaxError with a `body` property
  const syntaxWithBody = error as SyntaxError & { body?: unknown };
  if (error instanceof SyntaxError && syntaxWithBody.body !== undefined) {
    return sendError(res, 400, 'MALFORMED_JSON', 'Request body contains malformed JSON');
  }

  // Mongoose surfaces schema/type mismatches (e.g. an unparseable date or a
  // malformed ObjectId) as CastError/ValidationError. These are client errors,
  // not 500s, so map them to a 422 with the offending field.
  const mongooseError = error as {
    name?: string;
    path?: string;
    errors?: Record<string, { path?: string; message?: string }>;
  };
  if (mongooseError?.name === 'CastError') {
    const field = mongooseError.path ?? 'unknown';
    return sendError(res, 422, 'INVALID_FIELD_VALUE', 'One or more fields contain invalid values', [
      { field, message: `Invalid value for ${field}` },
    ]);
  }
  if (mongooseError?.name === 'ValidationError' && mongooseError.errors) {
    const details = Object.values(mongooseError.errors).map((issue) => ({
      field: issue.path ?? 'unknown',
      message: issue.message ?? 'Invalid value',
    }));
    return sendError(res, 422, 'INVALID_FIELD_VALUE', 'One or more fields contain invalid values', details);
  }

  logger.error('Unhandled error reached the central error handler', error);
  return sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'Something went wrong. Please try again later.');
};
