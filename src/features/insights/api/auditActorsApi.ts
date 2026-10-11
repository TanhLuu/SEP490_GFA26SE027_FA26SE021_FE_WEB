import { apiRequest, iamPath } from '@/core/api';
import { isAbortError, normalizeError } from '@/core/errors';

/** Minimal projection of the existing IAM AdminAccountDetail; not an Insights response field. */
interface ActorAccountDetail {
  account: { accountId: string; displayName: string };
}
export interface AuditActorName {
  displayName: string | null;
  status: 'FOUND' | 'NOT_FOUND' | 'UNAVAILABLE';
}

/** One read per distinct account on the visible page, at most four concurrent requests. */
export async function readAuditActorNames(ids: readonly string[], signal: AbortSignal) {
  const unique = [...new Set(ids)];
  const names: Record<string, AuditActorName> = {};
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(unique.length, 4) }, async () => {
      while (next < unique.length && !signal.aborted) {
        const id = unique[next++];
        if (!id) continue;
        try {
          const detail = await apiRequest<ActorAccountDetail>(
            iamPath(`/api/admin/accounts/${encodeURIComponent(id)}`),
            { authenticated: true, signal },
          );
          const name =
            detail.account?.accountId?.toLowerCase() === id.toLowerCase() &&
            typeof detail.account.displayName === 'string'
              ? detail.account.displayName.trim()
              : '';
          names[id] = { displayName: name || null, status: name ? 'FOUND' : 'UNAVAILABLE' };
        } catch (error) {
          if (signal.aborted || isAbortError(error)) throw error;
          names[id] = {
            displayName: null,
            status: normalizeError(error).status === 404 ? 'NOT_FOUND' : 'UNAVAILABLE',
          };
        }
      }
    }),
  );
  return names;
}
