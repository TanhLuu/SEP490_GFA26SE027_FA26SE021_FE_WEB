import {
  apiDownload,
  documentPageQuery,
  type DocumentPage,
  apiRequest,
  platformTenantPath,
  type HttpMethod,
} from '@/core/api';
import type {
  AssociationDocumentType,
  TenantChangeAttachment,
  TenantChangeInput,
  TenantChangeRequestView,
  TenantChangeStatus,
  TenantProfileChange,
} from '../model/tenantChangeRequests';

function call<T>(
  path: `/api/${string}`,
  method: HttpMethod = 'GET',
  body?: unknown,
  signal?: AbortSignal,
) {
  return apiRequest<T>(platformTenantPath(path), {
    method,
    body,
    signal,
    authenticated: true,
  });
}

const id = encodeURIComponent;
const tenantBase = (tenantId: string) => `/api/tenants/${id(tenantId)}` as const;

export const tenantChangeApi = {
  list(tenantId: string, signal?: AbortSignal) {
    return call<TenantChangeRequestView[]>(
      `${tenantBase(tenantId)}/change-requests`,
      'GET',
      undefined,
      signal,
    );
  },
  get(tenantId: string, requestId: string) {
    return call<TenantChangeRequestView>(
      `${tenantBase(tenantId)}/change-requests/${id(requestId)}`,
    );
  },
  create(tenantId: string, input: TenantChangeInput) {
    return call<TenantChangeRequestView>(`${tenantBase(tenantId)}/change-requests`, 'POST', input);
  },
  update(tenantId: string, requestId: string, input: TenantChangeInput & { version: number }) {
    return call<TenantChangeRequestView>(
      `${tenantBase(tenantId)}/change-requests/${id(requestId)}`,
      'PUT',
      input,
    );
  },
  transition(tenantId: string, requestId: string, action: 'submit' | 'cancel', version: number) {
    return call<TenantChangeRequestView>(
      `${tenantBase(tenantId)}/change-requests/${id(requestId)}/${action}`,
      'POST',
      { version },
    );
  },
  documentTypes(tenantId: string, signal?: AbortSignal) {
    return call<AssociationDocumentType[]>(
      `${tenantBase(tenantId)}/change-requests/document-types`,
      'GET',
      undefined,
      signal,
    );
  },
  upload(tenantId: string, requestId: string, version: number, file: File, documentType: string) {
    const form = new FormData();
    form.append('version', String(version));
    form.append('documentType', documentType);
    form.append('file', file);
    return call<TenantChangeAttachment>(
      `${tenantBase(tenantId)}/change-requests/${id(requestId)}/attachments`,
      'POST',
      form,
    );
  },
  removeAttachment(tenantId: string, requestId: string, attachmentId: string, version: number) {
    return call<null>(
      `${tenantBase(tenantId)}/change-requests/${id(requestId)}/attachments/${id(attachmentId)}`,
      'DELETE',
      { version },
    );
  },
  viewAttachment(
    tenantId: string | null,
    requestId: string,
    attachmentId: string,
    signal?: AbortSignal,
    page?: DocumentPage,
  ) {
    const scope = tenantId
      ? `${tenantBase(tenantId)}/change-requests`
      : '/api/admin/tenant-change-requests';
    return apiDownload(
      platformTenantPath(
        `${scope}/${id(requestId)}/attachments/${id(attachmentId)}/view` as `/api/${string}`,
      ),
      { authenticated: true, signal, query: documentPageQuery(page) },
    );
  },
  profileChanges(tenantId: string, admin: boolean, signal?: AbortSignal) {
    return call<TenantProfileChange[]>(
      admin
        ? `/api/admin/tenants/${id(tenantId)}/profile-changes`
        : `${tenantBase(tenantId)}/profile-changes`,
      'GET',
      undefined,
      signal,
    );
  },

  // ---- Super Admin ----
  queue(
    tenantId: string | null,
    status: TenantChangeStatus | null,
    signal?: AbortSignal,
    /** Only submissions the platform has kept waiting for more than 7 days. */
    reviewOverdue?: boolean,
  ) {
    return apiRequest<TenantChangeRequestView[]>(
      platformTenantPath('/api/admin/tenant-change-requests'),
      {
        query: {
          tenantId: tenantId ?? undefined,
          status: status ?? undefined,
          reviewOverdue: reviewOverdue ? 'true' : undefined,
        },
        signal,
        authenticated: true,
      },
    );
  },
  decide(
    requestId: string,
    decision: 'approve' | 'reject' | 'request-more-info',
    version: number,
    reason?: string,
  ) {
    return call<TenantChangeRequestView>(
      `/api/admin/tenant-change-requests/${id(requestId)}/${decision}`,
      'POST',
      { version, reason: reason ?? null },
    );
  },
};
