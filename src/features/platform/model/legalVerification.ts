import {
  closedByDeadline,
  type DocumentRequestDates,
  type DocumentRequestStage,
} from '@/shared/utils/documentRequest';
import { fileSizeMessage, fileTypeMessage, PROOF_FILE_TYPES } from '@/shared/utils/fileMessages';
import { changedMessage } from '@/core/errors';
import type { DecisionConsequence } from '@/shared/utils/decisionConsequence';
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
  /** The association opened it to add optional documents: it never suspends and only the association cancels it. */
  selfSubmitted?: boolean;
  /** Super Admin only, on the open round: what each decision does now. */
  consequences?: {
    approve: DecisionConsequence | null;
    requestMoreInfo: DecisionConsequence | null;
    reject: DecisionConsequence | null;
    cancel: DecisionConsequence | null;
  } | null;
}

/** One document type with its approved version and what the open round does with it. */
export interface LegalDocumentItem {
  code: string;
  name: string;
  description: string | null;
  required: boolean;
  approvedAt: string | null;
  approvedFiles: LegalDocument[];
  progress: 'REQUESTED' | 'DRAFT' | 'NEEDS_MORE' | 'IN_REVIEW' | null;
  /** The administrator can upload a file of this type on their own now. */
  canAdd: boolean;
}

export interface LegalChecklistItem {
  code: string;
  name: string;
  description: string | null;
  required: boolean;
  uploaded: boolean;
}

export interface SubmittedDocument {
  source: 'INITIAL' | 'REVERIFICATION' | 'SELF_SUBMITTED' | 'CHANGE_REQUEST';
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
  documents?: LegalDocumentItem[] | null;
  /** Why optional documents cannot be added on their own now; null when they can. */
  selfSubmissionBlocked?: string | null;
  /** Answer to an upload only: the dossier that took the file, even when another one is open by now. */
  savedVerificationId?: string | null;
}

/** The dossier an action is for. The version alone is not enough: every dossier starts again at 1. */
export interface LegalDossierRef {
  verificationId: string;
  version: number;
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
  selfSubmitted?: boolean;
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
  SUBMITTED: { label: 'Đang chờ nền tảng duyệt', tone: 'info' },
  NEED_MORE_INFO: { label: 'Cần bổ sung', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

export const legalKind: Record<LegalVerificationKind, string> = {
  INITIAL: 'Hồ sơ pháp lý ban đầu',
  REVERIFICATION: 'Xác minh lại',
};

/** Documents the association added on its own share the reverification flow but are not a platform request. */
export const legalTitle = (kind: LegalVerificationKind, selfSubmitted?: boolean) =>
  selfSubmitted ? 'Tự bổ sung giấy tờ' : legalKind[kind];

export const submittedSource: Record<SubmittedDocument['source'], string> = {
  INITIAL: 'Hồ sơ pháp lý',
  REVERIFICATION: 'Xác minh lại',
  SELF_SUBMITTED: 'Tự bổ sung giấy tờ',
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

/** Why the association cannot add optional documents on its own now. */
export const SELF_SUBMISSION_BLOCKS: Record<string, string> = {
  LEGAL_NOT_VERIFIED:
    'Hiệp hội cần được duyệt hồ sơ pháp lý trước khi tự bổ sung giấy tờ không bắt buộc.',
  TENANT_NOT_ACTIVE: 'Hiệp hội không đang hoạt động nên chưa thể tự bổ sung giấy tờ.',
  MANDATORY_DOCUMENTS_MISSING:
    'Hiệp hội đang thiếu giấy tờ bắt buộc. Hãy nộp giấy tờ bắt buộc trước, sau đó mới tự bổ sung giấy tờ không bắt buộc.',
  LEGAL_VERIFICATION_ALREADY_OPEN:
    'Đang có một hồ sơ chưa xử lý xong. Khi hồ sơ đó có kết quả, hiệp hội có thể bổ sung tiếp.',
  LEGAL_REQUEST_EXPIRED:
    'Hồ sơ tự bổ sung đã quá 14 ngày và đang được đóng. Tải lại trang sau ít phút để bắt đầu lại.',
  SELF_SUBMISSION_OWNER_UNKNOWN:
    'Chỉ tài khoản quản trị viên đã đăng ký hiệp hội mới tự bổ sung được giấy tờ.',
};

/** Service error codes, in Vietnamese. */
export const LEGAL_ERRORS: Record<string, string> = {
  ...SELF_SUBMISSION_BLOCKS,
  TENANT_TAX_ID_REQUIRED: 'Vui lòng nhập mã số thuế của hiệp hội trước khi gửi hồ sơ.',
  TENANT_TAX_ID_INVALID: TAX_ID_RULE,
  TENANT_TAX_ID_IN_USE:
    'Mã số thuế này đã có trên hệ thống. Vui lòng kiểm tra lại hoặc liên hệ hỗ trợ.',
  TENANT_TAX_ID_LOCKED:
    'Mã số thuế đã khai khi tham gia nền tảng. Muốn đổi, hãy gửi đề nghị thay đổi thông tin hiệp hội.',
  LEGAL_VERIFICATION_REQUIRED:
    'Hồ sơ pháp lý của hiệp hội cần được nền tảng duyệt trước khi chọn gói và thanh toán.',
  LEGAL_VERIFICATION_NOT_OPEN:
    'Hồ sơ pháp lý đã được duyệt. Giấy tờ bắt buộc chỉ nộp lại khi nền tảng yêu cầu hoặc qua yêu cầu thay đổi hồ sơ.',
  LEGAL_VERIFICATION_NOT_EDITABLE: 'Hồ sơ đang chờ duyệt hoặc đã xử lý nên không sửa được.',
  LEGAL_VERIFICATION_ALREADY_OPEN: 'Hiệp hội đang có một hồ sơ pháp lý chưa xử lý xong.',
  INVALID_LEGAL_VERIFICATION_TRANSITION: changedMessage('Hồ sơ'),
  LEGAL_DOCUMENTS_REQUIRED: 'Hãy tải đủ các loại giấy tờ bắt buộc trước khi gửi.',
  LEGAL_SUPPLEMENT_REQUIRED:
    'Chưa có thay đổi nào. Vui lòng sửa giấy tờ theo lý do nền tảng nêu trước khi gửi.',
  LEGAL_DOCUMENT_INVALID: `${fileTypeMessage(PROOF_FILE_TYPES)} ${fileSizeMessage('5 MB')}`,
  DOCUMENT_TYPE_FILE_LIMIT_REACHED:
    'Loại giấy tờ này đã đủ 5 tệp trong hồ sơ. Xóa bớt một tệp trước khi tải thêm.',
  LEGAL_DOCUMENT_LIMIT_REACHED:
    'Hồ sơ tối đa 20 tệp. Xóa bớt tệp cũ (nền tảng vẫn xem được trong lịch sử) trước khi tải thêm.',
  DOCUMENT_TYPE_NOT_ACTIVE: 'Loại giấy tờ này không còn dùng cho hiệp hội. Tải lại trang.',
  DOCUMENT_TYPE_NOT_REQUESTED: 'Lần xác minh lại này không yêu cầu loại giấy tờ đó.',
  LEGAL_DOCUMENT_TYPES_INVALID: 'Vui lòng chọn từ 1 đến 10 loại giấy tờ.',
  LEGAL_DOCUMENT_GROUPS_MIXED:
    'Mỗi yêu cầu chỉ gồm giấy tờ bắt buộc hoặc giấy tờ không bắt buộc. Danh mục có thể vừa thay đổi; hãy chọn lại.',
  LEGAL_REQUEST_EXPIRED:
    'Hồ sơ giấy tờ không bắt buộc đã quá hạn nên không nhận nữa. Hiệp hội không bị tạm đình chỉ.',
  LEGAL_DOCUMENT_TYPES_LIMIT: 'Mỗi hồ sơ tối đa 10 loại giấy tờ. Hãy gửi hồ sơ này trước.',
  LEGAL_VERIFICATION_NOT_OWN: 'Hồ sơ này do nền tảng yêu cầu nên hiệp hội không tự hủy được.',
  LEGAL_VERIFICATION_SELF_SUBMITTED:
    'Đây là giấy tờ hiệp hội tự bổ sung: chỉ duyệt, yêu cầu bổ sung hoặc từ chối.',
  LEGAL_CONSEQUENCE_CHANGED:
    'Hậu quả của thao tác vừa thay đổi nên chưa thực hiện. Hãy đọc lại nội dung mới rồi xác nhận lại.',
  LEGAL_REASON_REQUIRED: 'Vui lòng nhập lý do ít nhất 5 ký tự.',
  LEGAL_VERIFICATION_NOT_OVERDUE: 'Chỉ tạm đình chỉ khi yêu cầu có giấy tờ bắt buộc và đã quá hạn.',
  TENANT_NOT_ACTIVE: 'Hiệp hội không ở trạng thái phù hợp cho thao tác này.',
  TENANT_NOT_OPERATIONAL: 'Hiệp hội đã đóng nên không nộp hồ sơ được.',
  ASSOCIATION_NOT_ESTABLISHED: 'Hiệp hội chưa được quản trị nền tảng tạo.',
  DECISION_REASON_REQUIRED: 'Vui lòng nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.',
  DECISION_REASON_INVALID: 'Lý do tối đa 1.000 ký tự.',
};

/** The platform's request for documents the association still has to answer; null when nothing is asked. */
export function openLegalRequest(
  legal: AssociationLegalView | null | undefined,
): LegalVerificationView | null {
  const request = legal?.current;
  if (
    !request ||
    request.verification.kind !== 'REVERIFICATION' ||
    // The association's own optional documents are not a request of the platform.
    request.selfSubmitted ||
    !['DRAFT', 'NEED_MORE_INFO'].includes(request.verification.status) ||
    // Optional documents past the deadline: the platform closes the request, nothing is left to do.
    (request.overdue && request.verification.severity !== 'SUSPEND')
  )
    return null;
  return request;
}
