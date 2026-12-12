import type { Response } from 'express';

import type { FieldIssue } from '../errors/index.js';

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: FieldIssue[];
  };
}

export function sendSuccess<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ success: true, data });
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: FieldIssue[],
): Response {
  const body: ApiErrorBody = {
    success: false,
    error: details && details.length > 0 ? { code, message, details } : { code, message },
  };
  return res.status(status).json(body);
}
