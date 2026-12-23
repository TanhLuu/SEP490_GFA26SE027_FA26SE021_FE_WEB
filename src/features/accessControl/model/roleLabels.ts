import { type StatusTone } from '@/shared/ui';

import { type FormField } from '@/shared/ui/ManagementControls';

export const ROLE_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang sử dụng', tone: 'success' },
  INACTIVE: { label: 'Ngừng sử dụng', tone: 'neutral' },
};

/** Why the holder of a live role cannot sign in now; undefined when the account itself is fine. */
const ACCOUNT_ISSUES: Record<string, string> = {
  SUSPENDED: 'Tài khoản bị khóa',
  PENDING_VERIFICATION: 'Chờ xác minh email',
};
export const accountIssue = (status: string | null | undefined): string | undefined =>
  ACCOUNT_ISSUES[status ?? ''];

export const roleFields: FormField[] = [
  { key: 'name', label: 'Tên vai trò', max: 150 },
  { key: 'description', label: 'Mô tả', kind: 'multiline', max: 2000 },
];
