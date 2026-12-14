import { type AppError } from '@/core/errors';

export interface CompanySuggestion {
  companyId: string;
  displayName: string;
  /** Masked unless the term is the exact address. */
  ownerEmail?: string | null;
  relationship?: 'MEMBER' | 'INVITED' | null;
}

const ERRORS: Record<string, string> = {
  COMPANY_NOT_ACTIVE: 'Doanh nghiệp không còn hoạt động nên không mời được.',
  BUSINESS_OWNER_REQUIRED: 'Doanh nghiệp chưa có chủ tài khoản đang hoạt động để nhận lời mời.',
  INVALID_INVITATION_EXPIRY: 'Hạn phản hồi phải sau thời điểm hiện tại.',
  INVITATION_EXPIRY_TOO_LONG: 'Hạn phản hồi tối đa 30 ngày kể từ hôm nay.',
  INVITATION_EXPIRED: 'Lời mời đã hết hạn.',
  INVITATION_NOT_FOUND: 'Không tìm thấy lời mời.',
  MEMBERSHIP_APPLICATION_ALREADY_EXISTS:
    'Đã có yêu cầu gia nhập. Mở tab Yêu cầu đã gửi để theo dõi.',
  MEMBERSHIP_ALREADY_EXISTS: 'Doanh nghiệp đã là hội viên của hiệp hội.',
};

export const errorText = (error: AppError | undefined) =>
  error ? (ERRORS[error.code ?? ''] ?? error.message) : undefined;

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
  INVITED: 'Đang có lời mời',
};
