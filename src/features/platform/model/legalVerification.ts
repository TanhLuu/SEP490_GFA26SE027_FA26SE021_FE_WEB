import { apiRequest, platformTenantPath, type HttpMethod } from '@/core/api';

/**
 * Association legal dossier. The association uploads the document types the Super Admin shows to
 * associations and submits; the platform approves, rejects or asks for more. A plan can be bought
 * only after an approved dossier. The platform may later ask for documents again (reverification).
 */
export type LegalVerificationKind = 'INITIAL' | 'REVERIFICATION';
export type LegalVerificationStatus =
  'DRAFT' | 'SUBMITTED' | 'NEED_MORE_INFO' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LegalSeverity = 'NOTICE' | 'SUSPEND';

export interface LegalVerification {
  verificationId: string;
  tenantId: string;
  kind: LegalVerificationKind;
  status: LegalVerificationStatus;
  requestedDocumentTypes: string[];
  reason: string | null;
  dueAt: string | null;
  severity: LegalSeverity | null;
  suspendedByCase: boolean;
  decisionReason: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface LegalDocument {
  documentId: string;
  verificationId: string;
  documentTypeCode: string;
  documentTypeName: string;
  required: boolean;
  fileName: string;
  contentType: string;
  size: number;
  uploadedAt: string;
  submitted: boolean;
}

export interface LegalHistoryEntry {
  fromStatus: LegalVerificationStatus | null;
  toStatus: LegalVerificationStatus;
  reason: string | null;
  changedAt: string;
}

export interface LegalVerificationView {
  verification: LegalVerification;
  documents: LegalDocument[];
  history: LegalHistoryEntry[];
  overdue: boolean;
}

export interface LegalChecklistItem {
  code: string;
  name: string;
  description: string | null;
  required: boolean;
  uploaded: boolean;
}

export interface SubmittedDocument {
  source: 'INITIAL' | 'REVERIFICATION' | 'CHANGE_REQUEST';
  sourceId: string;
  sourceStatus: string;
  fileId: string;
  documentTypeCode: string | null;
  documentTypeName: string | null;
  fileName: string;
  contentType: string;
  size: number;
  uploadedAt: string;
}

export interface AssociationLegalView {
  tenantId: string;
  tenantName: string;
  tenantStatus: string;
  verifiedAt: string | null;
  canPurchase: boolean;
  current: LegalVerificationView | null;
  checklist: LegalChecklistItem[];
  previous: LegalVerificationView[];
  submittedDocuments: SubmittedDocument[];
}

export interface LegalQueueItem {
  verificationId: string;
  tenantId: string;
  tenantName: string;
  tenantStatus: string;
  kind: LegalVerificationKind;
  status: LegalVerificationStatus;
  submittedAt: string | null;
  dueAt: string | null;
  overdue: boolean;
  documentCount: number;
  updatedAt: string;
}

export interface LegalBadge {
  tenantId: string;
  verified: boolean;
  verifiedAt: string | null;
  reverificationOverdue: boolean;
}

/** Where the association acts: while being set up (its registration) or once operating (its tenant). */
export type LegalScope =
  | { kind: 'onboarding'; registrationId: string }
  | { kind: 'tenant'; tenantId: string }
  | { kind: 'admin'; tenantId: string };

type Tone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

export const legalStatus: Record<LegalVerificationStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Chờ hiệp hội nộp', tone: 'warning' },
  SUBMITTED: { label: 'Chờ nền tảng duyệt', tone: 'info' },
  NEED_MORE_INFO: { label: 'Cần bổ sung', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

export const legalKind: Record<LegalVerificationKind, string> = {
  INITIAL: 'Hồ sơ pháp lý ban đầu',
  REVERIFICATION: 'Xác minh lại',
};

export const submittedSource: Record<SubmittedDocument['source'], string> = {
  INITIAL: 'Hồ sơ pháp lý',
  REVERIFICATION: 'Xác minh lại',
  CHANGE_REQUEST: 'Yêu cầu thay đổi hồ sơ',
};

export const isEditable = (status: LegalVerificationStatus) =>
  status === 'DRAFT' || status === 'NEED_MORE_INFO';
export const isOpenLegal = (status: LegalVerificationStatus) =>
  isEditable(status) || status === 'SUBMITTED';

/** Service error codes, in Vietnamese. */
export const LEGAL_ERRORS: Record<string, string> = {
  LEGAL_VERIFICATION_REQUIRED:
    'Hồ sơ pháp lý của hiệp hội cần được nền tảng duyệt trước khi chọn gói và thanh toán.',
  LEGAL_VERIFICATION_NOT_OPEN:
    'Hồ sơ pháp lý đã được duyệt. Muốn cập nhật giấy tờ, hãy gửi yêu cầu thay đổi hồ sơ.',
  LEGAL_VERIFICATION_NOT_EDITABLE: 'Hồ sơ đang chờ duyệt hoặc đã xử lý nên không sửa được.',
  LEGAL_VERIFICATION_ALREADY_OPEN: 'Hiệp hội đang có một hồ sơ pháp lý chưa xử lý xong.',
  INVALID_LEGAL_VERIFICATION_TRANSITION: 'Trạng thái hồ sơ đã thay đổi. Dữ liệu đã được tải lại.',
  LEGAL_DOCUMENTS_REQUIRED: 'Hãy tải đủ các loại giấy tờ bắt buộc trước khi gửi.',
  LEGAL_DOCUMENT_INVALID: 'Chỉ nhận PDF, PNG hoặc JPEG đúng định dạng, tối đa 5 MB mỗi tệp.',
  LEGAL_DOCUMENT_LIMIT_REACHED: 'Mỗi hồ sơ tối đa 20 tệp.',
  LEGAL_DOCUMENT_ALREADY_SUBMITTED: 'Tệp đã gửi cho nền tảng thì không xóa được.',
  DOCUMENT_TYPE_NOT_ACTIVE: 'Loại giấy tờ này không còn dùng cho hiệp hội. Tải lại trang.',
  DOCUMENT_TYPE_NOT_REQUESTED: 'Lần xác minh lại này không yêu cầu loại giấy tờ đó.',
  LEGAL_DOCUMENT_TYPES_INVALID: 'Chọn từ 1 đến 10 loại giấy tờ khác nhau.',
  LEGAL_DUE_DAYS_INVALID: 'Hạn nộp phải từ 1 đến 90 ngày.',
  LEGAL_REASON_REQUIRED: 'Nhập lý do ít nhất 5 ký tự.',
  LEGAL_VERIFICATION_NOT_OVERDUE:
    'Chỉ tạm đình chỉ khi yêu cầu có mức "Tạm đình chỉ khi quá hạn" và đã quá hạn.',
  TENANT_NOT_ACTIVE: 'Hiệp hội không ở trạng thái phù hợp cho thao tác này.',
  TENANT_NOT_OPERATIONAL: 'Hiệp hội đã đóng nên không nộp hồ sơ được.',
  ASSOCIATION_NOT_ESTABLISHED: 'Hiệp hội chưa được Super Admin tạo.',
  DECISION_REASON_REQUIRED: 'Nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.',
  DECISION_REASON_INVALID: 'Lý do tối đa 1.000 ký tự.',
  CONCURRENCY_CONFLICT: 'Hồ sơ vừa được cập nhật ở nơi khác. Dữ liệu đã được tải lại.',
};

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
  upload(scope: LegalScope, version: number | null, documentType: string, file: File) {
    const form = new FormData();
    if (version !== null) form.append('version', String(version));
    form.append('documentType', documentType);
    form.append('file', file);
    return call<AssociationLegalView>(`${base(scope)}/documents`, 'POST', form);
  },
  remove(scope: LegalScope, documentId: string, version: number) {
    return call<AssociationLegalView>(`${base(scope)}/documents/${id(documentId)}`, 'DELETE', {
      version,
    });
  },
  submit(scope: LegalScope, version: number) {
    return call<AssociationLegalView>(`${base(scope)}/submit`, 'POST', { version });
  },
  documentPath(scope: LegalScope, documentId: string) {
    return platformTenantPath(`${base(scope)}/documents/${id(documentId)}/view`);
  },

  // ---- Super Admin ----
  queue(status: LegalVerificationStatus | 'OPEN' | null, signal?: AbortSignal) {
    return apiRequest<LegalQueueItem[]>(
      platformTenantPath('/api/admin/association-verifications'),
      {
        query: { status: status ?? undefined },
        signal,
        authenticated: true,
      },
    );
  },
  decide(
    verificationId: string,
    decision: 'approve' | 'reject' | 'request-more-info' | 'cancel',
    version: number,
    reason?: string,
  ) {
    return call<AssociationLegalView>(
      `/api/admin/association-verifications/${id(verificationId)}/${decision}`,
      'POST',
      { version, reason: reason?.trim() || null },
    );
  },
  suspend(verificationId: string, version: number) {
    return call<AssociationLegalView>(
      `/api/admin/association-verifications/${id(verificationId)}/suspend`,
      'POST',
      { version },
    );
  },
  reverify(
    tenantId: string,
    input: { documentTypes: string[]; reason: string; dueDays: number; severity: LegalSeverity },
  ) {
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
