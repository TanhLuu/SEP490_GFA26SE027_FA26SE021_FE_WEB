import { apiRequest, iamPath, type RequestContext } from '@/core/api';
import type { ServerPage } from '@/shared/types/serverRecords';
import type {
  AccountAction,
  AdminAccount,
  AdminAccountDetail,
} from '../model/accountAdministration';

const accounts = (path = '') => iamPath(`/api/admin/accounts${path}`);
const write = <T>(path: string, body: unknown, context: RequestContext = {}) =>
  apiRequest<T>(accounts(path), { method: 'POST', body, authenticated: true, ...context });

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
  changeStatus: (
    id: string,
    action: AccountAction,
    reason: string,
    version: number,
    context?: RequestContext,
  ) => write(`/${id}/${action}`, { reason, version }, context),
  handover: (id: string, input: HandoverInput, version: number, context?: RequestContext) =>
    write<{ emailAccepted?: boolean }>(`/${id}/handover`, { ...input, version }, context),
  revokeSessions: (id: string, reason: string, version: number, context?: RequestContext) =>
    write(`/${id}/sessions/revoke`, { reason, version }, context),
};
