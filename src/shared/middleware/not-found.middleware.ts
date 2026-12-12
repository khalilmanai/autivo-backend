import type { RequestHandler } from 'express';

import { sendError } from '../utils/api-response.util.js';

export const notFoundMiddleware: RequestHandler = (req, res) => {
  const message =
    process.env.NODE_ENV === 'production'
      ? 'The requested route does not exist'
      : `Route ${req.method} ${req.originalUrl} was not found`;
  return sendError(res, 404, 'ROUTE_NOT_FOUND', message);
};
