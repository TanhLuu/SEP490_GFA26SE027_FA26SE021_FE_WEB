import { isAbortError } from '@/core/errors';
import { platformApi } from '@/features/platform/api/platformApi';

/** Resolve only the visible breakdown page, at most four concurrent authorized Gateway requests. */
export async function readReportTenantNames(ids: readonly string[], signal: AbortSignal) {
  const names: Record<string, string> = {};
  const unique = [...new Set(ids)];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(unique.length, 4) }, async () => {
      while (next < unique.length && !signal.aborted) {
        const id = unique[next++];
        if (!id) continue;
        try {
          const tenant = await platformApi.adminTenant(id, signal);
          if (tenant.tenantId === id && tenant.legalName.trim())
            names[id] = tenant.legalName.trim();
        } catch (error) {
          if (signal.aborted || isAbortError(error)) throw error;
          // A missing/inaccessible tenant name never removes its observed report values.
        }
      }
    }),
  );
  return names;
}
