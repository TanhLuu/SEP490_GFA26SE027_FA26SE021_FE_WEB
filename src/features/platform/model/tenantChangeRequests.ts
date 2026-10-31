import { apiRequest, platformTenantPath, type HttpMethod } from '@/core/api';

/**
 * Association change requests: identity and contact values change only when Super Admin approves.
 * The association drafts (AWAITING_TENANT), attaches evidence and submits; the platform approves,
 * rejects or asks for more information (back to AWAITING_TENANT).
 */
export type TenantChangeStatus =
  'AWAITING_TENANT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface TenantChangeRequest {
  requestId: string;
  tenantId: string;
  status: TenantChangeStatus;
  reason: string;
  proposedLegalName: string | null;
  proposedDisplayName: string | null;
  proposedShortName: string | null;
  proposedContactEmail: string | null;
  proposedContactPhone: string | null;
  proposedAddressText: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

interface TenantCurrentValues {
  legalName: string;
  displayName: string;
  shortName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  addressText: string | null;
  status: string;
}

export interface TenantChangeAttachment {
  attachmentId: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
  submitted: boolean;
  /** Association document type (Super Admin catalog) the file proves; null on older files. */
  documentTypeCode?: string | null;
  documentTypeName?: string | null;
}

/** A document type the Super Admin shows to associations. */
export interface AssociationDocumentType {
  code: string;
  name: string;
  description: string | null;
  required: boolean;
}

export interface TenantChangeRequestView {
  request: TenantChangeRequest;
  current: TenantCurrentValues;
  attachments: TenantChangeAttachment[];
  tenantName?: string | null;
}

export interface TenantProfileChange {
  changeId: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  source: 'TENANT_EDIT' | 'REQUEST_APPROVED';
  requestId: string | null;
  changedAt: string;
}

export interface TenantChangeInput {
  reason: string;
  legalName?: string | null;
  displayName?: string | null;
  shortName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  addressText?: string | null;
}

/** Verified values in display order; `current` is the key in TenantCurrentValues. */
export const tenantVerifiedFields = [
  { key: 'legalName', proposed: 'proposedLegalName', label: 'Tên pháp lý', max: 255 },
  { key: 'displayName', proposed: 'proposedDisplayName', label: 'Tên hiển thị', max: 255 },
  { key: 'shortName', proposed: 'proposedShortName', label: 'Tên viết tắt', max: 100 },
  { key: 'contactEmail', proposed: 'proposedContactEmail', label: 'Email liên hệ', max: 320 },
  { key: 'contactPhone', proposed: 'proposedContactPhone', label: 'Số điện thoại', max: 10 },
  { key: 'addressText', proposed: 'proposedAddressText', label: 'Địa chỉ', max: 500 },
] as const;

export type TenantVerifiedField = (typeof tenantVerifiedFields)[number];

export const tenantHistoryFieldLabels: Record<string, string> = {
  LEGAL_NAME: 'Tên pháp lý',
  DISPLAY_NAME: 'Tên hiển thị',
  SHORT_NAME: 'Tên viết tắt',
  CONTACT_EMAIL: 'Email liên hệ',
  CONTACT_PHONE: 'Số điện thoại',
  ADDRESS: 'Địa chỉ',
  DESCRIPTION: 'Giới thiệu',
  LOGO: 'Logo',
  FAVICON: 'Biểu tượng trang',
  PRIMARY_COLOR: 'Màu chủ đạo',
  SECONDARY_COLOR: 'Màu phụ',
};

export const tenantChangeStatus: Record<
  TenantChangeStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  AWAITING_TENANT: { label: 'Chờ hiệp hội hoàn thiện', tone: 'warning' },
  SUBMITTED: { label: 'Chờ nền tảng duyệt', tone: 'info' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

export const isOpenTenantChange = (status: TenantChangeStatus) =>
  status === 'AWAITING_TENANT' || status === 'SUBMITTED';

/** Proposed values of a request, in display order. */
export const proposedFields = (request: TenantChangeRequest) =>
  tenantVerifiedFields.filter((field) => request[field.proposed] !== null);

/** Error codes returned by the service, in Vietnamese. */
export const TENANT_CHANGE_ERRORS: Record<string, string> = {
  CHANGE_REQUEST_ALREADY_OPEN:
    'Hiệp hội đang có một yêu cầu thay đổi chưa xử lý xong. Hãy hoàn thiện hoặc hủy yêu cầu đó trước.',
  LEGAL_CHANGE_DOCUMENT_REQUIRED:
    'Đổi tên pháp lý cần đính kèm quyết định hoặc giấy tờ chứng minh trước khi gửi.',
  ATTACHMENT_INVALID: 'Chỉ nhận PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp.',
  ATTACHMENT_LIMIT_REACHED: 'Mỗi yêu cầu tối đa 5 tệp đính kèm.',
  ATTACHMENT_ALREADY_SUBMITTED: 'Tệp đã gửi cho nền tảng thì không xóa được.',
  CHANGE_REQUEST_EMPTY: 'Hãy đề nghị ít nhất một thông tin khác với giá trị hiện tại.',
  CHANGE_REQUEST_REASON_REQUIRED: 'Vui lòng nhập lý do thay đổi.',
  CHANGE_REQUEST_NOT_EDITABLE: 'Yêu cầu đã gửi hoặc đã xử lý nên không sửa được nữa.',
  INVALID_CHANGE_REQUEST_TRANSITION: 'Trạng thái yêu cầu đã thay đổi. Dữ liệu đã được tải lại.',
  CONCURRENCY_CONFLICT: 'Yêu cầu vừa được cập nhật ở nơi khác. Dữ liệu đã được tải lại.',
  DECISION_REASON_REQUIRED: 'Nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.',
  DECISION_REASON_INVALID: 'Lý do tối đa 2.000 ký tự.',
  DOCUMENT_TYPE_REQUIRED: 'Chọn loại giấy tờ cho tệp trước khi đính kèm.',
  DOCUMENT_TYPE_NOT_ACTIVE:
    'Loại giấy tờ này không còn dùng cho hiệp hội. Tải lại trang và chọn loại khác.',
};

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
  transition(
    tenantId: string,
    requestId: string,
    action: 'submit' | 'cancel' | 'recall',
    version: number,
  ) {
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
  attachmentPath(tenantId: string | null, requestId: string, attachmentId: string) {
    const scope = tenantId
      ? `${tenantBase(tenantId)}/change-requests`
      : '/api/admin/tenant-change-requests';
    return platformTenantPath(
      `${scope}/${id(requestId)}/attachments/${id(attachmentId)}/view` as `/api/${string}`,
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
  queue(tenantId: string | null, status: TenantChangeStatus | null, signal?: AbortSignal) {
    return apiRequest<TenantChangeRequestView[]>(
      platformTenantPath('/api/admin/tenant-change-requests'),
      {
        query: { tenantId: tenantId ?? undefined, status: status ?? undefined },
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
