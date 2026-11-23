import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { EffectivePermissionsDto } from '@/core/auth';
import { AuthorityContext } from '@/features/accessControl/model/authorityContext';
import { useScopedAuthority } from '@/features/accessControl/model/useScopedAuthority';
import * as api from '@/features/accessControl/api/governanceApi';

const scope = { type: 'PLATFORM', id: null } as const;
const authority: EffectivePermissionsDto = {
  scopeType: 'PLATFORM',
  scopeId: null,
  mfaVerified: true,
  roles: [{ type: 'SYSTEM', code: 'SUPER_ADMIN' }],
  permissions: ['iam.roles.read'],
};

test('reuses the parent live proof and checks IAM again on explicit reload, including revocation', async () => {
  const live = vi
    .spyOn(api, 'liveAuthority')
    .mockResolvedValue({ ...authority, roles: [], permissions: [] });
  const { result } = renderHook(() => useScopedAuthority(scope), {
    wrapper: ({ children }) => <AuthorityContext value={authority}>{children}</AuthorityContext>,
  });
  await waitFor(() => expect(result.current.verified).toBe(true));
  expect(result.current.allows('iam.roles.read')).toBe(true);
  expect(live).not.toHaveBeenCalled();
  act(() => result.current.reload());
  await waitFor(() => expect(live).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(result.current.status).toBe('success'));
  expect(result.current.verified).toBe(false);
  expect(result.current.allows('iam.roles.read')).toBe(false);
});

test.each([
  { ...authority, scopeType: 'TENANT', scopeId: 'other' },
  { ...authority, roles: [{ type: 'CUSTOM', code: 'SUPER_ADMIN' }] },
  null,
] as (EffectivePermissionsDto | null)[])(
  'does not inherit a missing or mismatched scope/system role (%#)',
  async (inherited) => {
    const live = vi.spyOn(api, 'liveAuthority').mockResolvedValue(authority);
    const { result } = renderHook(() => useScopedAuthority(scope), {
      wrapper: ({ children }) => <AuthorityContext value={inherited}>{children}</AuthorityContext>,
    });
    await waitFor(() => expect(result.current.verified).toBe(true));
    expect(live).toHaveBeenCalledTimes(1);
  },
);
