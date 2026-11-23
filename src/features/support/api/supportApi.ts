import { apiRequest, platformTenantPath, type ApiRequestOptions } from '@/core/api';
import type {
  PageQuery,
  PagedResponse,
  SupportRequest,
  SupportRequestListItem,
} from '@/features/platform';
import type { CreateSupportInput } from '../model/support';
import { supportFileContentType } from '../model/supportFiles';

function call<T>(path: `/api/${string}`, options: Omit<ApiRequestOptions, 'authenticated'> = {}) {
  return apiRequest<T>(platformTenantPath(path), { ...options, authenticated: true });
}

const id = encodeURIComponent;

function submitSupportRequest(
  path: `/api/${string}`,
  input: CreateSupportInput,
  signal?: AbortSignal,
  files: readonly File[] = [],
) {
  if (files.length === 0)
    return call<SupportRequest>(path, {
      method: 'POST',
      body: input,
      signal,
      replayOnUnauthorized: false,
    });
  const form = new FormData();
  form.append('subject', input.subject);
  form.append('description', input.description);
  if (input.recipientTenantId) form.append('recipientTenantId', input.recipientTenantId);
  for (const file of files)
    form.append('files', new File([file], file.name, { type: supportFileContentType(file) }));
  return call<SupportRequest>(`${path}/with-files`, {
    method: 'POST',
    body: form,
    signal,
    replayOnUnauthorized: false,
  });
}

/** Support requests between associations, business owners and Super Admin (Gateway `/platform-tenant`). */
export const supportApi = {
  adminSupportRequests(
    query: PageQuery & { search?: string; status?: string; channel?: string },
    signal?: AbortSignal,
  ) {
    return call<PagedResponse<SupportRequestListItem>>('/api/admin/support-requests/page', {
      query: { ...query },
      signal,
    });
  },
  adminSupportRequest(requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/admin/support-requests/${id(requestId)}`, { signal });
  },
  // ---- Association (requester or receiving inbox) and business owner ----
  tenantSupportRequests(tenantId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>(
      `/api/tenants/${id(tenantId)}/support-requests/page`,
      { query: { ...query }, signal },
    );
  },
  tenantSupportRequest(tenantId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/tenants/${id(tenantId)}/support-requests/${id(requestId)}`, {
      signal,
    });
  },
  createSupportRequest(
    tenantId: string,
    body: CreateSupportInput,
    signal?: AbortSignal,
    files: readonly File[] = [],
  ) {
    return submitSupportRequest(
      `/api/tenants/${id(tenantId)}/support-requests`,
      body,
      signal,
      files,
    );
  },
  // ---- BUSINESS_OWNER: the company's own support channel to the platform ----
  companySupportRecipients(companyId: string, signal?: AbortSignal) {
    return call<{ tenantId: string; displayName: string }[]>(
      `/api/companies/${id(companyId)}/support-requests/recipients`,
      { signal },
    );
  },
  associationSupportInbox(tenantId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>(
      `/api/tenants/${id(tenantId)}/support-inbox`,
      { query: { ...query }, signal },
    );
  },
  associationSupportRequest(tenantId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/tenants/${id(tenantId)}/support-inbox/${id(requestId)}`, {
      signal,
    });
  },
  companySupportRequests(companyId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>(
      `/api/companies/${id(companyId)}/support-requests`,
      { query: { ...query }, signal },
    );
  },
  companySupportRequest(companyId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(
      `/api/companies/${id(companyId)}/support-requests/${id(requestId)}`,
      { signal },
    );
  },
  createCompanySupportRequest(
    companyId: string,
    body: CreateSupportInput,
    signal?: AbortSignal,
    files: readonly File[] = [],
  ) {
    return submitSupportRequest(
      `/api/companies/${id(companyId)}/support-requests`,
      body,
      signal,
      files,
    );
  },
};
