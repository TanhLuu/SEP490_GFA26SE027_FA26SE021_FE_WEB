import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { BusinessAssociationProvider } from '@/features/community/components/CommunityScopes';
import { useBusinessAssociations } from '@/features/community/model/scopeContext';
import { lookupApi } from '@/features/community/api/lookupApi';
import { AppError } from '@/core/errors';

vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({
    account: { id: 'account' },
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: 'company',
    },
  }),
}));

function Consumer() {
  const workspace = useBusinessAssociations();
  return (
    <>
      <p>{workspace?.current?.name}</p>
      <Link to="/business/next">Next</Link>
      <button onClick={workspace?.associations.reload}>Refresh</button>
    </>
  );
}

test('route/focus bursts retain the association list; stale and explicit reloads remain available', async () => {
  const read = vi.spyOn(lookupApi, 'myMemberships').mockResolvedValue({
    items: [
      {
        membershipId: 'm',
        tenantId: 't',
        companyId: 'company',
        packageId: 'p',
        status: 'ACTIVE',
      },
    ],
    page: 1,
    pageSize: 20,
    total: 1,
  });
  vi.spyOn(lookupApi, 'associations').mockResolvedValue({
    items: [{ tenantId: 't', displayName: 'Association', shortName: null }],
    page: 1,
    pageSize: 20,
    totalCount: 1,
    totalPages: 1,
  });
  const now = vi.spyOn(Date, 'now').mockReturnValue(100_000);
  render(
    <MemoryRouter>
      <BusinessAssociationProvider>
        <Consumer />
      </BusinessAssociationProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Association');
  fireEvent.click(screen.getByText('Next'));
  act(() => window.dispatchEvent(new Event('focus')));
  expect(read).toHaveBeenCalledTimes(1);
  now.mockReturnValue(161_000);
  act(() => window.dispatchEvent(new Event('focus')));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(screen.getByText('Association')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Refresh'));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
});

test('an authorization failure hides retained associations without an automatic retry loop', async () => {
  const read = vi.spyOn(lookupApi, 'myMemberships').mockResolvedValue({
    items: [
      {
        membershipId: 'm',
        tenantId: 't',
        companyId: 'company',
        packageId: 'p',
        status: 'ACTIVE',
      },
    ],
    page: 1,
    pageSize: 20,
    total: 1,
  });
  vi.spyOn(lookupApi, 'associations').mockResolvedValue({
    items: [{ tenantId: 't', displayName: 'Association', shortName: null }],
    page: 1,
    pageSize: 20,
    totalCount: 1,
    totalPages: 1,
  });
  render(
    <MemoryRouter>
      <BusinessAssociationProvider>
        <Consumer />
      </BusinessAssociationProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Association');
  read.mockRejectedValue(new AppError({ category: 'forbidden', status: 403 }));
  fireEvent.click(screen.getByText('Refresh'));
  await waitFor(() => expect(screen.queryByText('Association')).not.toBeInTheDocument());
  act(() => window.dispatchEvent(new Event('focus')));
  expect(read).toHaveBeenCalledTimes(2);
});
