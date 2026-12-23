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
  /** Reason given by the administrator who last changed the status; null for self-service changes. */
  statusReason?: string | null;
  statusChangedAt?: string | null;
  statusChangedByName?: string | null;
}
export interface AdminAccountDetail {
  account: AdminAccount;
  failedLoginCount: number;
  lockedUntil: string | null;
  lastFailedLoginAt: string | null;
  lastMfaFailureAt: string | null;
  effectiveSystemRoles: string[];
  /** Associations this account administers alone; locking it leaves them without an administrator. */
  soleAdministratorOfTenants?: string[];
  /** Association staff: their association removes and adds them, so the account is not handed over here. */
  isStaff?: boolean;
}
export type AccountAction = 'suspend' | 'reactivate';
export function accountActions(account: AdminAccount, actorId: string): AccountAction[] {
  if (account.accountId === actorId) return [];
  const actions: AccountAction[] = [];
  if (account.status === 'ACTIVE' || account.status === 'PENDING_VERIFICATION')
    actions.push('suspend');
  if (account.status === 'SUSPENDED') actions.push('reactivate');
  return actions;
}
export const accountActionLabels: Record<AccountAction, string> = {
  suspend: 'Khóa tài khoản',
  reactivate: 'Mở khóa tài khoản',
};
