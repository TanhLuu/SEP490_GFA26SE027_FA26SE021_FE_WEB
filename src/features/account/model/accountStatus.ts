import type { AccountStatus } from '@/core/auth';

/** Labels for the IAM `AccountStatus` enum values. */
export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  PENDING_VERIFICATION: 'Chờ xác thực email',
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đang bị khóa',
  SUSPENDED: 'Tạm ngưng',
  DEACTIVATED: 'Ngừng hoạt động',
};

export function getAccountStatusLabel(status: string): string {
  return status in ACCOUNT_STATUS_LABELS
    ? ACCOUNT_STATUS_LABELS[status as AccountStatus]
    : 'Không xác định';
}
