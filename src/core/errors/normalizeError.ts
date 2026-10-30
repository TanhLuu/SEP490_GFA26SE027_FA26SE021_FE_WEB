import { AppError, isAppError, type ErrorCategory } from './AppError';

function categoryForStatus(status: number): ErrorCategory {
  if (status === 400 || status === 422) return 'validation';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 423) return 'locked';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  return 'unexpected';
}

function readString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : undefined;
}

/**
 * Converts an HTTP error response into an AppError. Only the documented ProblemDetails
 * extensions (`code`, `correlationId`) are read; everything else is discarded.
 */
export async function errorFromResponse(response: Response): Promise<AppError> {
  let code: string | undefined;
  let field: string | undefined;
  let correlationId = response.headers.get('X-Correlation-ID') ?? undefined;

  try {
    const body: unknown = await response.json();
    if (body !== null && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      const candidate = readString(record, 'field');
      if (candidate && /^[A-Za-z][A-Za-z0-9.[\]]{0,79}$/.test(candidate)) field = candidate;
      code =
        readString(record, 'code') ??
        (typeof record.extensions === 'object' && record.extensions !== null
          ? readString(record.extensions as Record<string, unknown>, 'code')
          : undefined) ??
        readString(record, 'title');
      correlationId =
        readString(record, 'correlationId') ??
        (typeof record.extensions === 'object' && record.extensions !== null
          ? readString(record.extensions as Record<string, unknown>, 'correlationId')
          : undefined) ??
        correlationId;
    }
  } catch {
    // Non-JSON error bodies (routing/infrastructure failures) fall back to the HTTP status.
  }

  return new AppError({
    category: categoryForStatus(response.status),
    status: response.status,
    code,
    field,
    correlationId,
    retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
  });
}

/** Converts a thrown value (for example a failed fetch) into an AppError. */
export function normalizeError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (error instanceof TypeError) return new AppError({ category: 'network' });
  return new AppError({ category: 'unexpected' });
}
