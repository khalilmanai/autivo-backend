export interface FieldIssue {
  field: string;
  message: string;
}

/**
 * Base class for every expected (operational) error in the application.
 * Carries an HTTP status, a stable machine-readable code and optional
 * per-field details so the central error handler can serialize it safely.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: FieldIssue[];

  constructor(message: string, statusCode: number, code: string, details?: FieldIssue[]) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, new.target);
  }
}
