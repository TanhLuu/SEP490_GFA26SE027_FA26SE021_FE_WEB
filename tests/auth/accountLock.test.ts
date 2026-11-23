import { expect, test } from 'vitest';
import type { AccountStatus } from '@/core/auth';
import {
  accountActions,
  type AdminAccount,
} from '@/features/adminAccounts/model/accountAdministration';

const account = (status: AccountStatus, emailVerified = true): AdminAccount => ({
  accountId: 'target',
  email: 'target@example.test',
  displayName: 'Target account',
  phone: null,
  status,
  emailVerified,
  creationSource: 'SELF_REGISTRATION',
  createdAt: '2026-11-17T00:00:00Z',
  updatedAt: '2026-11-17T00:00:00Z',
  version: 0,
  lastSuccessfulLoginAt: null,
  mfaEnabled: false,
  activeSessionCount: 0,
});

test.each<AccountStatus>(['ACTIVE', 'PENDING_VERIFICATION'])(
  'an administrator can lock a %s account',
  (status) => {
    expect(accountActions(account(status, status === 'ACTIVE'), 'admin')).toEqual(['suspend']);
  },
);

test.each([true, false])('a locked account can be unlocked when emailVerified=%s', (verified) => {
  expect(accountActions(account('SUSPENDED', verified), 'admin')).toEqual(['reactivate']);
});

test('the acting administrator cannot change their own account state', () => {
  expect(accountActions(account('ACTIVE'), 'target')).toEqual([]);
});
