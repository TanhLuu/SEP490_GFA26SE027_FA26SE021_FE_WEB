import { apiRequest, iamPath, insightsPath } from '@/core/api';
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

interface TenantAuditActor {
  accountId: string;
  kind: 'PLATFORM' | 'ACCOUNT';
  displayName: string | null;
}

/**
 * Names behind an association's own activity log, resolved by Insights through IAM (one call per page). A platform
 * administrator is never named; Insights only answers for accounts recorded in that association's log.
 */
export async function readTenantAuditActorNames(
  tenantId: string,
  ids: readonly string[],
  signal: AbortSignal,
): Promise<Record<string, AuditActorName>> {
  const unique = [...new Set(ids)].slice(0, 50);
  if (unique.length === 0) return {};
  const query = unique.map((id) => `ids=${encodeURIComponent(id)}`).join('&');
  const rows = await apiRequest<TenantAuditActor[]>(
    insightsPath(`/api/insights/tenants/${encodeURIComponent(tenantId)}/audit/actors?${query}`),
    { authenticated: true, signal },
  );
  const names: Record<string, AuditActorName> = {};
  for (const row of rows) {
    names[row.accountId.toLowerCase()] = {
      displayName: row.kind === 'PLATFORM' ? 'Quản trị nền tảng' : row.displayName,
      status: 'FOUND',
    };
  }
  return names;
}
