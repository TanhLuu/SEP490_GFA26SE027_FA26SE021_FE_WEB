import {
  closedByDeadline,
  type DocumentRequestDates,
  type DocumentRequestStage,
} from '@/shared/utils/documentRequest';
import { TAX_ID_RULE } from '@/shared/validation/taxId';
/**
 * Association legal dossier. The association uploads the document types the Super Admin shows to
 * associations and submits; the platform approves, rejects or asks for more. A plan can be bought
 * only after an approved dossier. The platform may later ask for documents again (reverification).
 */
export type LegalVerificationKind = 'INITIAL' | 'REVERIFICATION';
export type LegalVerificationStatus =
  'DRAFT' | 'SUBMITTED' | 'NEED_MORE_INFO' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
/** Set by the service: SUSPEND when the request holds mandatory documents, NOTICE when it holds optional ones. */
export type LegalSeverity = 'NOTICE' | 'SUSPEND';

interface LegalVerification {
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
  /** A reviewed file the association later removed: kept for the platform's history, not in the current dossier. */
  removedAt?: string | null;
}

interface LegalHistoryEntry {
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
  /** Removed by the association after review: kept as history, no longer in the current dossier or request. */
  removedAt?: string | null;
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
  /** Declared by the association with its first dossier; changes later only through a change request. */
  taxId?: string | null;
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
  severity?: LegalSeverity | null;
  decidedAt?: string | null;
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

const STAGES: Record<LegalVerificationStatus, DocumentRequestStage> = {
  DRAFT: 'AWAITING',
  NEED_MORE_INFO: 'SUPPLEMENT',
  SUBMITTED: 'SUBMITTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

type LegalFacts = Pick<LegalVerification, 'status' | 'dueAt' | 'submittedAt'> & {
  severity?: LegalSeverity | null;
  decidedAt?: string | null;
};

/** A round as a request for documents, for the one date that matters now. */
export const legalDates = (item: LegalFacts): DocumentRequestDates => ({
  stage: STAGES[item.status],
  mandatory: item.severity === 'SUSPEND',
  dueAt: item.dueAt,
  submittedAt: item.submittedAt,
  decidedAt: item.decidedAt,
});

/** The badge of a round; a request the platform closed at its deadline says so. */
export const legalBadge = (item: LegalFacts) =>
  closedByDeadline(legalDates(item))
    ? { ...legalStatus.CANCELLED, label: 'Đã tự đóng' }
    : legalStatus[item.status];

/** Title of a history line: one that keeps the status is the platform's own update, e.g. a new deadline. */
export const legalStepTitle = (entry: LegalHistoryEntry) =>
  entry.fromStatus === entry.toStatus
    ? 'Hệ thống cập nhật yêu cầu'
    : legalStatus[entry.toStatus].label;

export const isEditable = (status: LegalVerificationStatus) =>
  status === 'DRAFT' || status === 'NEED_MORE_INFO';
export const isOpenLegal = (status: LegalVerificationStatus) =>
  isEditable(status) || status === 'SUBMITTED';

/** Service error codes, in Vietnamese. */
export const LEGAL_ERRORS: Record<string, string> = {
  TENANT_TAX_ID_REQUIRED: 'Nhập mã số thuế của hiệp hội trước khi gửi hồ sơ.',
  TENANT_TAX_ID_INVALID: TAX_ID_RULE,
  TENANT_TAX_ID_IN_USE: 'Mã số thuế đã thuộc một hiệp hội khác trên hệ thống.',
  TENANT_TAX_ID_LOCKED:
    'Mã số thuế đã khai khi tham gia nền tảng. Muốn đổi, hãy gửi đề nghị thay đổi thông tin hiệp hội.',
  LEGAL_VERIFICATION_REQUIRED:
    'Hồ sơ pháp lý của hiệp hội cần được nền tảng duyệt trước khi chọn gói và thanh toán.',
  LEGAL_VERIFICATION_NOT_OPEN:
    'Hồ sơ pháp lý đã được duyệt. Muốn cập nhật giấy tờ, hãy gửi yêu cầu thay đổi hồ sơ.',
  LEGAL_VERIFICATION_NOT_EDITABLE: 'Hồ sơ đang chờ duyệt hoặc đã xử lý nên không sửa được.',
  LEGAL_VERIFICATION_ALREADY_OPEN: 'Hiệp hội đang có một hồ sơ pháp lý chưa xử lý xong.',
  INVALID_LEGAL_VERIFICATION_TRANSITION: 'Trạng thái hồ sơ đã thay đổi. Dữ liệu đã được tải lại.',
  LEGAL_DOCUMENTS_REQUIRED: 'Hãy tải đủ các loại giấy tờ bắt buộc trước khi gửi.',
  LEGAL_SUPPLEMENT_REQUIRED:
    'Hồ sơ chưa thay đổi kể từ khi nền tảng trả lại. Hãy thay hoặc bổ sung giấy tờ theo lý do được nêu rồi gửi lại.',
  LEGAL_DOCUMENT_INVALID: 'Chỉ nhận PDF, PNG hoặc JPEG đúng định dạng, tối đa 5 MB mỗi tệp.',
  DOCUMENT_TYPE_FILE_LIMIT_REACHED:
    'Loại giấy tờ này đã đủ 5 tệp trong hồ sơ. Xóa bớt một tệp trước khi tải thêm.',
  LEGAL_DOCUMENT_LIMIT_REACHED:
    'Hồ sơ tối đa 20 tệp. Xóa bớt tệp cũ (nền tảng vẫn xem được trong lịch sử) trước khi tải thêm.',
  DOCUMENT_TYPE_NOT_ACTIVE: 'Loại giấy tờ này không còn dùng cho hiệp hội. Tải lại trang.',
  DOCUMENT_TYPE_NOT_REQUESTED: 'Lần xác minh lại này không yêu cầu loại giấy tờ đó.',
  LEGAL_DOCUMENT_TYPES_INVALID: 'Chọn từ 1 đến 10 loại giấy tờ khác nhau.',
  LEGAL_DOCUMENT_GROUPS_MIXED:
    'Mỗi yêu cầu chỉ gồm giấy tờ bắt buộc hoặc giấy tờ không bắt buộc. Danh mục có thể vừa thay đổi; hãy chọn lại.',
  LEGAL_REQUEST_EXPIRED:
    'Yêu cầu bổ sung giấy tờ không bắt buộc đã quá hạn nên không nhận hồ sơ nữa. Hiệp hội không bị tạm đình chỉ.',
  LEGAL_REASON_REQUIRED: 'Nhập lý do ít nhất 5 ký tự.',
  LEGAL_VERIFICATION_NOT_OVERDUE: 'Chỉ tạm đình chỉ khi yêu cầu có giấy tờ bắt buộc và đã quá hạn.',
  TENANT_NOT_ACTIVE: 'Hiệp hội không ở trạng thái phù hợp cho thao tác này.',
  TENANT_NOT_OPERATIONAL: 'Hiệp hội đã đóng nên không nộp hồ sơ được.',
  ASSOCIATION_NOT_ESTABLISHED: 'Hiệp hội chưa được Super Admin tạo.',
  DECISION_REASON_REQUIRED: 'Nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.',
  DECISION_REASON_INVALID: 'Lý do tối đa 1.000 ký tự.',
  CONCURRENCY_CONFLICT: 'Hồ sơ vừa được cập nhật ở nơi khác. Dữ liệu đã được tải lại.',
};
