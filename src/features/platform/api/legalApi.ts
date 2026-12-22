import type { PagedResponse } from '../model/contracts';
import {
  apiDownload,
  documentPageQuery,
  type DocumentPage,
  apiRequest,
  platformTenantPath,
  type HttpMethod,
} from '@/core/api';
import type {
  AssociationLegalView,
  LegalBadge,
  LegalDossierRef,
  LegalQueueItem,
  LegalScope,
  LegalVerificationStatus,
} from '../model/legalVerification';

function call<T>(
  path: `/api/${string}`,
  method: HttpMethod = 'GET',
  body?: unknown,
  signal?: AbortSignal,
) {
  return apiRequest<T>(platformTenantPath(path), { method, body, signal, authenticated: true });
}

const id = encodeURIComponent;

function base(scope: LegalScope): `/api/${string}` {
  switch (scope.kind) {
    case 'onboarding':
      return `/api/association-registrations/${id(scope.registrationId)}/legal-verification`;
    case 'tenant':
      return `/api/tenants/${id(scope.tenantId)}/legal-verification`;
    default:
      return `/api/admin/tenants/${id(scope.tenantId)}/legal-verification`;
  }
}

export const legalApi = {
  get(scope: LegalScope, signal?: AbortSignal) {
    return call<AssociationLegalView>(base(scope), 'GET', undefined, signal);
  },
  /** `dossier` is the open one the file is for, null when nothing is open yet. */
  upload(scope: LegalScope, dossier: LegalDossierRef | null, documentType: string, file: File) {
    const form = new FormData();
    if (dossier) {
      form.append('verificationId', dossier.verificationId);
      form.append('version', String(dossier.version));
    }
    form.append('documentType', documentType);
    form.append('file', file);
    return call<AssociationLegalView>(`${base(scope)}/documents`, 'POST', form);
  },
  remove(scope: LegalScope, documentId: string, version: number) {
    return call<AssociationLegalView>(`${base(scope)}/documents/${id(documentId)}`, 'DELETE', {
      version,
    });
  },
  /** `taxId` is the association's own tax ID, declared with its first dossier. */
  submit(scope: LegalScope, dossier: LegalDossierRef, taxId?: string | null) {
    const { verificationId, version } = dossier;
    return call<AssociationLegalView>(
      `${base(scope)}/submit`,
      'POST',
      taxId ? { verificationId, version, taxId } : { verificationId, version },
    );
  },
  /** Optional documents the association added on its own, any time before the platform decides. */
  cancelOwn(scope: LegalScope, { verificationId, version }: LegalDossierRef) {
    return call<AssociationLegalView>(`${base(scope)}/cancel`, 'POST', {
      verificationId,
      version,
    });
  },
  viewDocument(scope: LegalScope, documentId: string, signal?: AbortSignal, page?: DocumentPage) {
    return apiDownload(platformTenantPath(`${base(scope)}/documents/${id(documentId)}/view`), {
      authenticated: true,
      signal,
      query: documentPageQuery(page),
    });
  },

  // ---- Super Admin ----
  queue(
    query: {
      status: LegalVerificationStatus | 'OPEN' | 'ALL';
      page: number;
      pageSize: number;
      dueBy?: string;
      /** Only submissions the platform has kept waiting for more than 7 days. */
      reviewOverdue?: 'true';
    },
    signal?: AbortSignal,
  ) {
    return apiRequest<PagedResponse<LegalQueueItem>>(
      platformTenantPath('/api/admin/association-verifications'),
      {
        query,
        signal,
        authenticated: true,
      },
    );
  },
  decide(
    verificationId: string,
    decision: 'approve' | 'reject' | 'request-more-info' | 'cancel',
    version: number,
    reason: string,
    /** The consequence the Super Admin confirmed; the service does nothing when it changed. */
    consequence: string,
  ) {
    return call<AssociationLegalView>(
      `/api/admin/association-verifications/${id(verificationId)}/${decision}`,
      'POST',
      { version, reason: reason.trim() || null, consequence },
    );
  },
  suspend(verificationId: string, version: number) {
    return call<AssociationLegalView>(
      `/api/admin/association-verifications/${id(verificationId)}/suspend`,
      'POST',
      { version },
    );
  },
  reverify(tenantId: string, input: { documentTypes: string[]; reason: string }) {
    return call<AssociationLegalView>(
      `/api/admin/tenants/${id(tenantId)}/legal-verification/reverification`,
      'POST',
      input,
    );
  },

  // ---- Public ----
  badge(tenantId: string, signal?: AbortSignal) {
    return apiRequest<LegalBadge>(
      platformTenantPath(`/api/public/associations/${id(tenantId)}/legal-badge`),
      { signal },
    );
  },
};
