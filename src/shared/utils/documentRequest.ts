import { formatDate, formatDateTime } from './formatDateTime';

/** Days a company or an association has to answer a request for documents; the service sets it. */
export const DOCUMENT_REQUEST_DAYS = 14;

export type DocumentRequestStage =
  'AWAITING' | 'SUPPLEMENT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface DocumentRequestDates {
  stage: DocumentRequestStage;
  /** The request holds mandatory documents: missing the deadline or a rejection suspends the owner. */
  mandatory: boolean;
  dueAt?: string | null;
  submittedAt?: string | null;
  decidedAt?: string | null;
}

/** The platform closed an unanswered request for optional documents by itself. */
export function closedByDeadline(request: DocumentRequestDates): boolean {
  return (
    request.stage === 'CANCELLED' &&
    !request.mandatory &&
    Date.parse(request.decidedAt ?? '') >= Date.parse(request.dueAt ?? '')
  );
}

/**
 * The one date that matters now, in words. A submitted request never shows its deadline: once the documents are sent,
 * waiting for the review cannot make them late.
 */
export function documentRequestStatus(
  request: DocumentRequestDates,
): { text: string; late: boolean } | null {
  const due = formatDateTime(request.dueAt);
  const submitted = formatDate(request.submittedAt);
  const decided = formatDate(request.decidedAt);
  switch (request.stage) {
    case 'AWAITING':
    case 'SUPPLEMENT':
      if (!due) return null;
      if (Date.parse(request.dueAt ?? '') <= Date.now())
        return request.mandatory
          ? { text: 'Đã quá hạn – Tạm đình chỉ', late: true }
          : { text: 'Đã tự đóng – Không bị đình chỉ', late: false };
      return {
        text: `${request.stage === 'AWAITING' ? 'Hạn nộp' : 'Hạn bổ sung'}: ${due}`,
        late: false,
      };
    case 'SUBMITTED':
      return submitted ? { text: `Đã nộp: ${submitted} – Đang chờ xét duyệt`, late: false } : null;
    case 'APPROVED':
      return decided ? { text: `Đã duyệt: ${decided}`, late: false } : null;
    case 'REJECTED':
      return decided ? { text: `Bị từ chối: ${decided}`, late: false } : null;
    case 'CANCELLED':
      if (closedByDeadline(request)) return { text: 'Đã tự đóng – Không bị đình chỉ', late: false };
      return decided ? { text: `Đã đóng: ${decided}`, late: false } : null;
  }
}

/** What happens with a request for this group of documents, said the same way for both sides. */
export function documentRequestTerms(
  owner: 'Doanh nghiệp' | 'Hiệp hội',
  mandatory: boolean,
): string {
  return mandatory
    ? `${owner} có ${DOCUMENT_REQUEST_DAYS} ngày để nộp đầy đủ giấy tờ. Quá hạn hoặc bị từ chối, ${owner.toLowerCase()} sẽ bị tạm đình chỉ.`
    : `${owner} có ${DOCUMENT_REQUEST_DAYS} ngày để bổ sung giấy tờ. Không nộp hoặc bị từ chối sẽ không bị tạm đình chỉ.`;
}
