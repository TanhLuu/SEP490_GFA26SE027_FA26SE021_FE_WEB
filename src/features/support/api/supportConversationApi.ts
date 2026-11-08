import { apiDownload, apiRequest, platformTenantPath } from '@/core/api';
import { supportFileContentType } from '../model/supportFiles';

const id = encodeURIComponent;

/** Opaque reference to one support conversation; only this module reads `key`. */
export interface SupportThread {
  readonly key: `/api/${string}`;
}

/**
 * The conversation as seen by its participant: the receiving association's inbox, the requesting
 * association or company, or Super Admin.
 */
export function supportThread(input: {
  requestId: string;
  tenantId?: string;
  companyId?: string;
  inboxTenantId?: string;
}): SupportThread {
  const { requestId, tenantId, companyId, inboxTenantId } = input;
  const scope = inboxTenantId
    ? `tenants/${id(inboxTenantId)}`
    : tenantId
      ? `tenants/${id(tenantId)}`
      : companyId
        ? `companies/${id(companyId)}`
        : 'admin';
  const channel = inboxTenantId ? 'support-inbox' : 'support-requests';
  return { key: `/api/${scope}/${channel}/${id(requestId)}` };
}

const path = (thread: SupportThread, suffix: string) =>
  platformTenantPath(`${thread.key}${suffix}` as `/api/${string}`);

/** Messages and image attachments of a support conversation (Gateway family `/platform-tenant`). */
export const supportConversationApi = {
  messages: <T>(thread: SupportThread, page: number, signal?: AbortSignal) =>
    apiRequest<T>(path(thread, '/messages'), {
      authenticated: true,
      query: { page, pageSize: 20 },
      signal,
    }),
  /** Reply, reopen or resolve; never replayed after a session refresh. */
  act: <T>(thread: SupportThread, action: string, body: unknown) =>
    apiRequest<T>(path(thread, `/${action}`), {
      method: 'POST',
      body,
      authenticated: true,
      replayOnUnauthorized: false,
    }),
  upload: <T>(thread: SupportThread, file: File) => {
    const form = new FormData();
    form.append('file', new File([file], file.name, { type: supportFileContentType(file) }));
    return apiRequest<T>(path(thread, '/attachments'), {
      method: 'POST',
      body: form,
      authenticated: true,
      replayOnUnauthorized: false,
    });
  },
  download: (thread: SupportThread, attachmentId: string, signal?: AbortSignal) =>
    apiDownload(path(thread, `/attachments/${id(attachmentId)}/download`), {
      authenticated: true,
      signal,
    }),
};
