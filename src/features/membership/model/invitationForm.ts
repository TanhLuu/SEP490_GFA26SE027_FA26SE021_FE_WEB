import { type AppError, getErrorMessage, NOT_FOUND_MESSAGE } from '@/core/errors';

export interface CompanySuggestion {
  companyId: string;
  displayName: string;
  /** Masked unless the term is the exact address. */
  ownerEmail?: string | null;
  relationship?: 'MEMBER' | 'APPLIED' | 'INVITED' | null;
}

const ERRORS: Record<string, string> = {
  COMPANY_NOT_ACTIVE: 'Doanh nghiệp không còn hoạt động nên không mời được.',
  BUSINESS_OWNER_REQUIRED: 'Doanh nghiệp chưa có chủ tài khoản đang hoạt động để nhận lời mời.',
  INVALID_INVITATION_EXPIRY: 'Hạn phản hồi phải sau thời điểm hiện tại.',
  INVITATION_EXPIRY_TOO_LONG: 'Hạn phản hồi tối đa 30 ngày kể từ hôm nay.',
  INVITATION_EXPIRED: 'Lời mời đã hết hạn.',
  INVITATION_NOT_FOUND: NOT_FOUND_MESSAGE,
  INVITATION_ALREADY_PENDING:
    'Doanh nghiệp đang có lời mời chưa phản hồi. Hủy lời mời đó nếu muốn mời lại.',
  INVALID_INVITATION_TRANSITION:
    'Lời mời này đã được phản hồi hoặc đã hủy. Tải lại để xem kết quả.',
  MEMBERSHIP_APPLICATION_ALREADY_EXISTS:
    'Doanh nghiệp đã gửi hồ sơ gia nhập. Vào Hồ sơ gia nhập để xét duyệt.',
  MEMBERSHIP_ALREADY_EXISTS:
    'Doanh nghiệp đã là hội viên của hiệp hội. Nếu gói đã hết hạn, doanh nghiệp chỉ cần mua gói mới.',
};

export const errorText = (error: AppError | undefined) =>
  error ? (ERRORS[error.code ?? ''] ?? getErrorMessage(error)) : undefined;

/** Invitations are answered within 30 days at most (the end of the 30th day, Vietnam time). */
export const MAX_INVITATION_DAYS = 30;

/** yyyy-mm-dd of the day `offset` days from today, for date inputs. */
export function localDay(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const RELATION: Record<string, string> = {
  MEMBER: 'Đã là hội viên',
  APPLIED: 'Đã gửi hồ sơ',
  INVITED: 'Đang có lời mời',
};
