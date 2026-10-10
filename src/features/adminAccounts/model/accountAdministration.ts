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
export type AccountAction = 'suspend' | 'reactivate' | 'deactivate';
export function accountActions(account: AdminAccount, actorId: string): AccountAction[] {
  if (account.accountId === actorId) return [];
  const actions: AccountAction[] = [];
  if (account.status === 'ACTIVE') actions.push('suspend');
  if (['SUSPENDED', 'DEACTIVATED'].includes(account.status) && account.emailVerified)
    actions.push('reactivate');
  if (account.status !== 'DEACTIVATED') actions.push('deactivate');
  return actions;
}
export const accountActionLabels: Record<AccountAction, string> = {
  suspend: 'Tạm ngưng',
  reactivate: 'Kích hoạt lại',
  deactivate: 'Vô hiệu hóa',
};
