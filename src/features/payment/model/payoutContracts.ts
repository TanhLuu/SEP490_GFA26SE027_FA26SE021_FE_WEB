import type { StatusTone } from '@/shared/ui/StatusBadge';

export type PayoutReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
export type WebhookStatus =
  'REGISTERED' | 'NOT_CONFIGURED' | 'URL_INVALID' | 'REJECTED' | 'UNAVAILABLE';

/** One receiving account as Billing returns it; keys are never sent back. */
export interface PayoutAccount {
  payoutAccountId: string | null;
  tenantId?: string | null;
  merchantId: string | null;
  credentialConfigured: boolean;
  status: 'ACTIVE' | 'INACTIVE' | null;
  reviewStatus?: PayoutReviewStatus | null;
  version: string | null;
  updatedAt: string | null;
  webhookStatus?: WebhookStatus | null;
  /** Declared by the submitter. */
  bankBin?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  accountHolder?: string | null;
  /** Confirmed by PayOS for the submitted keys. */
  providerBankBin?: string | null;
  providerAccountNumber?: string | null;
  providerAccountName?: string | null;
  providerCheckedAt?: string | null;
  holderMatches?: boolean | null;
  /** False is expected for VietQR Pro, which pays through an intermediary account. */
  bankMatches?: boolean | null;
  numberMatches?: boolean | null;
  submittedBy?: string | null;
  submittedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  /** Set while a Super Admin keeps this account from receiving money. */
  lockedAt?: string | null;
  lockedBy?: string | null;
  createdAt?: string | null;
}

/** Approved account (receiving or stopped), newest open/refused request, and the version guarding the next change. */
export interface PayoutSetup {
  current: PayoutAccount | null;
  request: PayoutAccount | null;
  version: string | null;
  webhookStatus?: WebhookStatus | null;
}

export const REVIEW_STATUS: Record<PayoutReviewStatus, { label: string; tone: StatusTone }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút / thay thế', tone: 'neutral' },
};

// NOT_CONFIGURED and REJECTED show nothing: payments are still reconciled by polling.
export const WEBHOOK_FEEDBACK: Partial<
  Record<WebhookStatus, { tone: 'success' | 'warning' | 'danger'; message: string }>
> = {
  REGISTERED: {
    tone: 'success',
    message: 'Đã đăng ký webhook với PayOS. Thanh toán sẽ được xác nhận tự động.',
  },
  URL_INVALID: {
    tone: 'danger',
    message:
      'URL webhook cấu hình trên máy chủ không phải địa chỉ HTTPS công khai. Liên hệ quản trị hệ thống.',
  },
  UNAVAILABLE: {
    tone: 'warning',
    message: 'Chưa liên lạc được PayOS để đăng ký webhook. Thanh toán vẫn được đối soát định kỳ.',
  },
};
