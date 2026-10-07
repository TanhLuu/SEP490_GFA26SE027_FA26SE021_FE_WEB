import { getErrorMessage, type AppError } from '@/core/errors';
export const BILLING = '/billing-payment/api/billing';
export const PLATFORM_SELECTOR = { iamScopeType: 'PLATFORM' };
export interface ReconciliationItem {
  itemId: string;
  paymentTransactionId: string | null;
  providerTransactionId: string;
  providerAmount: number;
  systemAmount: number | null;
  matchStatus: string;
  note: string | null;
}
export interface Reconciliation {
  batchId: string;
  providerCode: string;
  periodStart: string;
  periodEnd: string;
  status: 'OPEN' | 'MATCHED' | 'NEED_REVIEW' | 'CLOSED';
  closedAt: string | null;
  items: ReconciliationItem[];
}
export interface ReconciliationRequest {
  batchId: string;
  periodStart: string;
  periodEnd: string;
}
const messages: Record<string, string> = {
  RECONCILIATION_UNRESOLVED: 'Batch còn chênh lệch, không thể đóng.',
  RECONCILIATION_REQUEST_CONFLICT:
    'Batch ID đã tồn tại với kỳ khác; giữ nguyên yêu cầu và kiểm tra batch.',
  RECONCILIATION_BATCH_TOO_LARGE: 'Kỳ đối soát có quá nhiều payment intents. Backend giới hạn 500.',
  MOMO_SECRETS_NOT_CONFIGURED: 'Chưa có cấu hình provider cho đối soát.',
  TRUSTED_IDENTITY_ADAPTER_NOT_CONFIGURED: 'Billing chưa cấu hình xác minh danh tính IAM.',
  IAM_DEPENDENCY_UNAVAILABLE: 'Billing chưa kết nối được IAM.',
  OUTBOX_NOT_FOUND: 'Không tìm thấy outbox event.',
  OUTBOX_NOT_FAILED: 'Outbox event không ở trạng thái FAILED.',
  UNSUPPORTED_OUTBOX_CONTRACT: 'Contract sự kiện chưa được hỗ trợ.',
  INVALID_OUTBOX_CONTRACT: 'Contract outbox không hợp lệ; không thể retry.',
  INBOX_NOT_FOUND: 'Không tìm thấy inbox event.',
  INBOX_NOT_RECOVERABLE: 'Inbox không thể retry: cần FAILED và đúng một handler phù hợp.',
  RECONCILIATION_FORBIDDEN: 'Không có quyền Super Admin PLATFORM để đối soát.',
};
export const financeError = (e: AppError) => messages[e.code ?? ''] ?? getErrorMessage(e);
