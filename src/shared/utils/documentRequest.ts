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

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parts(value: string | null | undefined) {
  const time = value ? Date.parse(value) : NaN;
  if (Number.isNaN(time)) return null;
  const found = Object.fromEntries(PARTS.formatToParts(time).map((x) => [x.type, x.value]));
  return {
    time,
    day: `${found.day}/${found.month}/${found.year}`,
    clock: `${found.hour}:${found.minute}`,
  };
}

/** `dd/MM/yyyy HH:mm`: a deadline ends at an exact time, not at the end of the day. */
export function formatDeadline(value: string | null | undefined): string | null {
  const at = parts(value);
  return at ? `${at.day} ${at.clock}` : null;
}

/** The platform closed an unanswered request for optional documents by itself. */
export function closedByDeadline(request: DocumentRequestDates): boolean {
  const due = parts(request.dueAt);
  const decided = parts(request.decidedAt);
  return (
    request.stage === 'CANCELLED' &&
    !request.mandatory &&
    due !== null &&
    decided !== null &&
    decided.time >= due.time
  );
}

/**
 * The one date that matters now, in words. A submitted request never shows its deadline: once the documents are sent,
 * waiting for the review cannot make them late.
 */
export function documentRequestStatus(
  request: DocumentRequestDates,
): { text: string; late: boolean } | null {
  const due = parts(request.dueAt);
  const submitted = parts(request.submittedAt);
  const decided = parts(request.decidedAt);
  switch (request.stage) {
    case 'AWAITING':
    case 'SUPPLEMENT':
      if (!due) return null;
      if (due.time <= Date.now())
        return request.mandatory
          ? { text: 'Đã quá hạn – Tạm đình chỉ', late: true }
          : { text: 'Đã tự đóng – Không bị đình chỉ', late: false };
      return {
        text: `${request.stage === 'AWAITING' ? 'Hạn nộp' : 'Hạn bổ sung'}: ${due.day} ${due.clock}`,
        late: false,
      };
    case 'SUBMITTED':
      return submitted
        ? { text: `Đã nộp: ${submitted.day} – Đang chờ xét duyệt`, late: false }
        : null;
    case 'APPROVED':
      return decided ? { text: `Đã duyệt: ${decided.day}`, late: false } : null;
    case 'REJECTED':
      return decided ? { text: `Bị từ chối: ${decided.day}`, late: false } : null;
    case 'CANCELLED':
      if (closedByDeadline(request)) return { text: 'Đã tự đóng – Không bị đình chỉ', late: false };
      return decided ? { text: `Đã đóng: ${decided.day}`, late: false } : null;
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
