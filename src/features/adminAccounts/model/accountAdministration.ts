import type { AccountStatus } from '@/core/auth';
export interface AdminAccount {
  accountId: string;
  email: string;
  displayName: string;
  phone: string | null;
  status: AccountStatus;
  emailVerified: boolean;
  creationSource: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  lastSuccessfulLoginAt: string | null;
  mfaEnabled: boolean;
  activeSessionCount: number;
}
export interface AdminAccountDetail {
  account: AdminAccount;
  failedLoginCount: number;
  lockedUntil: string | null;
  lastFailedLoginAt: string | null;
  lastMfaFailureAt: string | null;
  effectiveSystemRoles: string[];
}
export function accountActions(account: AdminAccount, actorId: string) {
  if (account.accountId === actorId) return [];
  return [
    ...(['ACTIVE', 'LOCKED'].includes(account.status) ? ['suspend'] : []),
    ...(account.status === 'ACTIVE' ? ['lock'] : []),
    ...(account.status === 'SUSPENDED' && account.emailVerified ? ['reactivate'] : []),
    ...(account.status === 'LOCKED' && account.emailVerified ? ['unlock'] : []),
    ...(account.status !== 'DEACTIVATED' ? ['deactivate'] : []),
  ];
}
export const accountActionLabels: Record<string, string> = {
  suspend: 'Tạm ngưng',
  lock: 'Khóa',
  reactivate: 'Kích hoạt lại',
  unlock: 'Mở khóa',
  deactivate: 'Vô hiệu hóa',
};
