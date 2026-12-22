import { adminCompanyApi, registrationApi } from '@/features/company';
import { payoutAccountApi } from '@/features/payment';
import { legalApi, tenantChangeApi } from '@/features/platform';
import { supportApi } from '@/features/support';
import { platformPaths } from '../platformPaths';

type Page = { items?: unknown[]; total?: number; totalCount?: number };
const total = (page: Page) => page.total ?? page.totalCount ?? page.items?.length ?? 0;

/**
 * Super Admin sidebar counts, keyed by menu path: the same waiting queues as the overview's
 * "Cần xử lý", so the menu and the overview always agree.
 */
export const platformNavCounts = {
  [platformPaths.legalVerifications]: async (signal: AbortSignal) =>
    (await legalApi.queue({ status: 'SUBMITTED', page: 1, pageSize: 1 }, signal)).totalCount,
  [platformPaths.changeRequests]: async (signal: AbortSignal) =>
    (await tenantChangeApi.queue(null, 'SUBMITTED', signal)).length,
  [platformPaths.payoutRequests]: async (signal: AbortSignal) =>
    (await payoutAccountApi.payoutRequests<unknown[]>({ status: 'PENDING' }, signal)).length,
  '/admin/companies?tab=registrations': async (signal: AbortSignal) =>
    total(
      (await registrationApi.queue({ status: 'SUBMITTED', page: 1, pageSize: 1 }, signal)) as Page,
    ),
  '/admin/companies?tab=verification': async (signal: AbortSignal) =>
    total(
      (await adminCompanyApi.cases({ status: 'SUBMITTED', page: 1, pageSize: 1 }, signal)) as Page,
    ),
  [platformPaths.support]: async (signal: AbortSignal) => {
    const [open, inProgress] = await Promise.all(
      ['OPEN', 'IN_PROGRESS'].map((status) =>
        supportApi.adminSupportRequests({ page: 1, pageSize: 1, status }, signal),
      ),
    );
    return total(open as Page) + total(inProgress as Page);
  },
} as const;
