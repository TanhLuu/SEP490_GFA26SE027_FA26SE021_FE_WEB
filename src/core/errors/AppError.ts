/** Safe, user-facing error categories shared by every feature. */
export type ErrorCategory =
  | 'validation'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'locked'
  | 'rate_limited'
  | 'network'
  | 'server'
  | 'unexpected';

export interface AppErrorDetails {
  category: ErrorCategory;
  status?: number;
  /** Stable backend error code (ProblemDetails `code`), when the backend supplied one. */
  code?: string;
  correlationId?: string;
  retryAfterSeconds?: number;
  field?: string;
}

/**
 * Normalized application error. Never carries raw response bodies, stack traces, or request values,
 * so it is safe to render and to report.
 */
export class AppError extends Error {
  readonly category: ErrorCategory;
  readonly status?: number;
  readonly code?: string;
  readonly correlationId?: string;
  readonly retryAfterSeconds?: number;
  readonly field?: string;

  constructor(details: AppErrorDetails) {
    super(details.code ?? details.category);
    this.name = 'AppError';
    this.category = details.category;
    this.status = details.status;
    this.code = details.code;
    this.correlationId = details.correlationId;
    this.retryAfterSeconds = details.retryAfterSeconds;
    this.field = details.field;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
