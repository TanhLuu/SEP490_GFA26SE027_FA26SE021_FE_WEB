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

export type AccountStatusTone = 'success' | 'warning' | 'danger' | 'neutral';

/** Visual tone of a status badge; the label text always carries the meaning too. */
export function getAccountStatusTone(status: string): AccountStatusTone {
  if (status === 'ACTIVE') return 'success';
  if (status === 'PENDING_VERIFICATION') return 'warning';
  if (status === 'LOCKED' || status === 'SUSPENDED' || status === 'DEACTIVATED') return 'danger';
  return 'neutral';
}
