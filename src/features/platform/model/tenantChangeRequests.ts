import { changedMessage } from '@/core/errors';
import { fileSizeMessage, fileTypeMessage, PROOF_FILE_TYPES } from '@/shared/utils/fileMessages';
import { PHONE_INPUT_MAX_LENGTH } from '@/shared/validation/phone';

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
  proposedTaxId: string | null;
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
  taxId: string | null;
}

export interface TenantChangeAttachment {
  attachmentId: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
  submitted: boolean;
  /** A reviewed file the association later removed: kept for the platform's history, no longer part of the request. */
  removedAt?: string | null;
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
  taxId?: string | null;
  displayName?: string | null;
  shortName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  addressText?: string | null;
}

/** Verified values in display order; `current` is the key in TenantCurrentValues. */
export const tenantVerifiedFields = [
  { key: 'legalName', proposed: 'proposedLegalName', label: 'Tên pháp lý', max: 255 },
  { key: 'taxId', proposed: 'proposedTaxId', label: 'Mã số thuế', max: 14 },
  { key: 'displayName', proposed: 'proposedDisplayName', label: 'Tên hiển thị', max: 255 },
  { key: 'shortName', proposed: 'proposedShortName', label: 'Tên viết tắt', max: 100 },
  { key: 'contactEmail', proposed: 'proposedContactEmail', label: 'Email liên hệ', max: 320 },
  {
    key: 'contactPhone',
    proposed: 'proposedContactPhone',
    label: 'Số điện thoại',
    max: PHONE_INPUT_MAX_LENGTH,
  },
  { key: 'addressText', proposed: 'proposedAddressText', label: 'Địa chỉ', max: 500 },
] as const;

export type TenantVerifiedField = (typeof tenantVerifiedFields)[number];

export const tenantHistoryFieldLabels: Record<string, string> = {
  LEGAL_NAME: 'Tên pháp lý',
  TAX_ID: 'Mã số thuế',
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
  SUBMITTED: { label: 'Đang chờ nền tảng duyệt', tone: 'info' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

export const isOpenTenantChange = (status: TenantChangeStatus) =>
  status === 'AWAITING_TENANT' || status === 'SUBMITTED';

/** Proposed values of a request, in display order. */
export const proposedFields = (request: TenantChangeRequest) =>
  tenantVerifiedFields.filter((field) => request[field.proposed] !== null);

export const LEGAL_CHANGE_NEEDS_DOCUMENTS =
  'Thay đổi tên pháp lý hoặc mã số thuế cần kèm giấy tờ chứng minh.';
export const NOTHING_CHANGED =
  'Chưa có thay đổi nào. Vui lòng sửa ít nhất một thông tin trước khi gửi.';

/** Error codes returned by the service, in Vietnamese. */
export const TENANT_CHANGE_ERRORS: Record<string, string> = {
  CHANGE_REQUEST_ALREADY_OPEN:
    'Hiệp hội đang có một yêu cầu thay đổi chưa xử lý xong. Hãy hoàn thiện hoặc hủy yêu cầu đó trước.',
  LEGAL_CHANGE_DOCUMENT_REQUIRED: LEGAL_CHANGE_NEEDS_DOCUMENTS,
  TENANT_TAX_ID_INVALID:
    'Mã số thuế gồm 10 chữ số, hoặc 13 chữ số dạng 0123456787-001 với đơn vị phụ thuộc, và phải đúng chữ số kiểm tra.',
  TENANT_TAX_ID_IN_USE:
    'Mã số thuế này đã có trên hệ thống. Vui lòng kiểm tra lại hoặc liên hệ hỗ trợ.',
  ATTACHMENT_INVALID: `${fileTypeMessage(PROOF_FILE_TYPES)} ${fileSizeMessage('5 MB')}`,
  ATTACHMENT_LIMIT_REACHED:
    'Mỗi yêu cầu tối đa 5 tệp đính kèm. Xóa bớt tệp cũ (nền tảng vẫn xem được trong lịch sử) trước khi đính kèm thêm.',
  CHANGE_REQUEST_EMPTY: NOTHING_CHANGED,
  CHANGE_REQUEST_REASON_REQUIRED: 'Vui lòng nhập lý do thay đổi.',
  CHANGE_REQUEST_NOT_EDITABLE: 'Yêu cầu đã gửi hoặc đã xử lý nên không sửa được nữa.',
  INVALID_CHANGE_REQUEST_TRANSITION: changedMessage('Yêu cầu'),
  DECISION_REASON_REQUIRED: 'Vui lòng nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.',
  DECISION_REASON_INVALID: 'Lý do tối đa 2.000 ký tự.',
  DOCUMENT_TYPE_REQUIRED: 'Vui lòng chọn loại giấy tờ cho tệp trước khi đính kèm.',
  DOCUMENT_TYPE_NOT_ACTIVE:
    'Loại giấy tờ này không còn dùng cho hiệp hội. Tải lại trang và chọn loại khác.',
};
