import { apiRequest, communityEventPath } from '@/core/api';

/** Plain query object; null, undefined and empty-string values are omitted. */
type Query = object;

function toQuery(query?: Query) {
  if (!query) return undefined;
  const result: Record<string, string | number | undefined> = {};
  for (const [key, value] of Object.entries(query) as [string, unknown][]) {
    if (value === null || value === undefined || value === '') continue;
    if (typeof value === 'string' || typeof value === 'number') result[key] = value;
    else if (typeof value === 'boolean') result[key] = String(value);
  }
  return result;
}

/** Authenticated GET on a tenant-scoped Community & Event route (through the API Gateway). */
export function communityRead<T>(
  tenantId: string,
  path: `/${string}`,
  signal?: AbortSignal,
  query?: Query,
): Promise<T> {
  return apiRequest<T>(communityEventPath(tenantId, path), {
    authenticated: true,
    signal,
    query: toQuery(query),
  });
}

/** Authenticated command. Lifecycle commands without a body still send `{}` (JSON content type). */
export function communityWrite<T>(
  tenantId: string,
  path: `/${string}`,
  method: 'POST' | 'PUT',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(communityEventPath(tenantId, path), {
    method,
    authenticated: true,
    body: body ?? {},
    signal,
  });
}

export const segment = (value: string) => encodeURIComponent(value);
