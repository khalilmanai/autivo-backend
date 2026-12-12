import { rateLimit } from 'express-rate-limit';

import { env } from '../../config/env.js';
import { sendError } from '../utils/api-response.util.js';

export function createRateLimiter(windowMs: number, max: number): ReturnType<typeof rateLimit> {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.nodeEnv === 'test',
    handler: (_req, res) => {
      sendError(
        res,
        429,
        'RATE_LIMIT_EXCEEDED',
        'Too many requests from this address. Please slow down and try again later.',
      );
    },
  });
}
