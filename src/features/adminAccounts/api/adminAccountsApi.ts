import { apiRequest, iamPath, insightsPath, type RequestContext } from '@/core/api';
import type { ServerPage } from '@/shared/types/serverRecords';
import type {
  AccountAction,
  AdminAccount,
  AdminAccountDetail,
} from '../model/accountAdministration';

const accounts = (path = '') => iamPath(`/api/admin/accounts${path}`);
const write = <T>(path: string, body: unknown, context: RequestContext = {}) =>
  apiRequest<T>(accounts(path), { method: 'POST', body, authenticated: true, ...context });

/** One audited event of an account (Insights audit, filtered on the account as resource). */
export interface AccountHistoryEvent {
  auditEventId: string;
  action: string;
  actorType: 'ACCOUNT' | 'SYSTEM' | 'PROVIDER';
  actorId: string | null;
  result: 'SUCCESS' | 'FAILURE' | 'DENIED';
  occurredAt: string;
}

/** One administrator action on an account (IAM): who, when, why and the status before and after. */
export interface AccountStatusChange {
  eventId: string;
  action: string;
  occurredAt: string;
  actorAccountId: string | null;
  actorName: string | null;
  reason: string | null;
  previousStatus: string | null;
  status: string | null;
}

const DAY = 86_400_000;

export interface HandoverInput {
  email: string;
  displayName: string;
  reason: string;
}

export const adminAccountsApi = {
  list: (query: Record<string, string | number | null>, signal?: AbortSignal) =>
    apiRequest<ServerPage<AdminAccount>>(accounts(), { authenticated: true, signal, query }),
  get: (id: string, signal?: AbortSignal) =>
    apiRequest<AdminAccountDetail>(accounts(`/${id}`), { authenticated: true, signal }),
  /** Lock/unlock actions and historical administrator events, newest first, with reasons. */
  statusHistory: (id: string, signal?: AbortSignal) =>
    apiRequest<AccountStatusChange[]>(accounts(`/${id}/status-history`), {
      authenticated: true,
      signal,
    }),
  /** The account's audited events of the last 365 days, newest first (IAM events use the account as resource). */
  history: (id: string, signal?: AbortSignal) => {
    const end = Date.now();
    return apiRequest<{ items: AccountHistoryEvent[]; total: number }>(
      insightsPath('/api/admin/insights/audit'),
      {
        authenticated: true,
        signal,
        query: {
          Start: new Date(end - 365 * DAY).toISOString(),
          End: new Date(end).toISOString(),
          ResourceId: id,
          Page: 1,
          Size: 100,
        },
      },
    );
  },
  changeStatus: (
    id: string,
    action: AccountAction,
    reason: string,
    version: number,
    context?: RequestContext,
  ) => write(`/${id}/${action}`, { reason, version }, context),
  handover: (id: string, input: HandoverInput, version: number, context?: RequestContext) =>
    write<{ emailAccepted?: boolean }>(`/${id}/handover`, { ...input, version }, context),
  /** For a holder who lost the authenticator app and the recovery codes; a temporary password goes to the current email. */
  resetMfa: (id: string, reason: string, version: number, context?: RequestContext) =>
    write<{ emailAccepted?: boolean }>(`/${id}/mfa/reset`, { reason, version }, context),
  revokeSessions: (id: string, reason: string, version: number, context?: RequestContext) =>
    write(`/${id}/sessions/revoke`, { reason, version }, context),
};
