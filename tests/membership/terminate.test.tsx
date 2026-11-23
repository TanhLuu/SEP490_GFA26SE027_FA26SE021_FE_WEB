import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { MemberDetailPage } from '@/features/membership/pages/MemberDetailPage';

const mocks = vi.hoisted(() => ({ membership: vi.fn(), act: vi.fn() }));

vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      role: 'ASSOCIATION_ADMIN',
      scopeType: 'TENANT',
      scopeId: 'tenant-a',
      permissions: [],
    },
  }),
}));
vi.mock('@/features/membership/api/membershipApi', () => ({
  membershipApi: {
    membership: mocks.membership,
    membershipSection: vi.fn(async () => []),
    act: mocks.act,
  },
}));
vi.mock('@/features/tenant', () => ({
  TenantColorScope: ({ children }: { children: ReactNode }) => children,
  AssociationAvailabilityNotice: () => null,
}));
vi.mock('@/features/directory', () => ({
  EntityName: ({ name }: { name?: string }) => <span>{name ?? 'Doanh nghiệp'}</span>,
  NamedRecordFacts: () => null,
}));
vi.mock('@/features/membership/components/MemberCompanyProfile', () => ({
  MemberCompanyProfile: () => null,
}));

const pendingFee = {
  membershipId: 'm-1',
  tenantId: 'tenant-a',
  companyId: 'c-1',
  companyName: 'Công nghệ Thiên Minh',
  status: 'PENDING_FEE',
  version: 3,
};

beforeEach(() => {
  mocks.membership.mockResolvedValue(pendingFee);
});

function mount() {
  render(
    <MemoryRouter initialEntries={['/association/memberships/m-1']}>
      <Routes>
        <Route path="/association/memberships/:id" element={<MemberDetailPage association />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('WEB-MEMBER-004 [A] AA terminating a member with an unpaid purchase cancels it first on consent', async () => {
  mocks.act
    .mockRejectedValueOnce(
      new AppError({ category: 'conflict', status: 409, code: 'MEMBERSHIP_PAYMENT_IN_PROGRESS' }),
    )
    .mockResolvedValueOnce({ ...pendingFee, status: 'CANCELLED' });
  const user = userEvent.setup();
  mount();

  await user.click(await screen.findByRole('button', { name: 'Chấm dứt tư cách hội viên' }));
  await user.type(screen.getByLabelText('Lý do chấm dứt tư cách hội viên'), 'Vi phạm điều lệ');
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Chấm dứt tư cách hội viên' }),
  );

  const consent = await screen.findByRole('button', { name: 'Hủy khoản chờ và chấm dứt' });
  expect(mocks.act.mock.calls[0]?.[3]).toEqual({ version: 3, reason: 'Vi phạm điều lệ' });
  await waitFor(() => expect(consent).toBeEnabled());
  await user.click(consent);

  await waitFor(() => expect(mocks.act).toHaveBeenCalledTimes(2));
  expect(mocks.act.mock.calls[1]?.[2]).toBe('cancel');
  expect(mocks.act.mock.calls[1]?.[3]).toEqual({
    version: 3,
    reason: 'Vi phạm điều lệ',
    cancelPendingPurchase: true,
  });
});
