import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const assoc = `/company-membership/api/association/tenants/${tenant}`;
const admin = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;
const member = {
  membershipId: 'member-1',
  companyId: 'company-1',
  companyName: 'Công ty Minh Phát',
  packageName: 'Gói Vàng',
  status: 'ACTIVE',
  startsAt: '2026-01-01T00:00:00Z',
  endsAt: '2027-01-01T00:00:00Z',
};
const application = {
  applicationId: 'application-1',
  companyId: 'company-2',
  companyName: 'Công ty An Phát',
  invitationId: 'invite-1',
  status: 'SUBMITTED',
  submittedAt: '2026-10-14T00:00:00Z',
  reviewedAt: null,
};

function hub(path = '/association/memberships') {
  const server = installIamServer({
    ...signedInHandlers(),
    [`GET ${assoc}/memberships`]: () => ({ status: 200, body: { items: [member], total: 1 } }),
    [`GET ${assoc}/membership-applications`]: () => ({
      status: 200,
      body: { items: [application], total: 1 },
    }),
    [`GET ${assoc}/membership-invitations`]: () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { ...renderApp(path, { storage, accessContext: admin }), server };
}

it('shows members, pending applications and invitations as tabs of one page with counts', async () => {
  const { user, router } = hub();
  const tabs = await screen.findByRole('tablist', { name: 'Hội viên' });
  expect(await within(tabs).findByRole('tab', { name: 'Hội viên (1)' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await within(tabs).findByRole('tab', { name: 'Hồ sơ gia nhập (1)' })).toBeInTheDocument();
  const row = (await screen.findByRole('link', { name: 'Công ty Minh Phát' })).closest(
    'tr',
  ) as HTMLElement;
  expect(row).toHaveTextContent('Gói Vàng');
  expect(row).toHaveTextContent('Đang hoạt động');
  await user.click(within(tabs).getByRole('tab', { name: /Hồ sơ gia nhập/ }));
  expect(router.state.location.search).toBe('?tab=applications');
  const pending = (await screen.findByText('Công ty An Phát')).closest('tr') as HTMLElement;
  expect(pending).toHaveTextContent('Từ lời mời');
  expect(pending).toHaveTextContent('Chờ duyệt');
  expect(within(pending).getByRole('link', { name: 'Xem và duyệt' })).toHaveAttribute(
    'href',
    '/association/membership-applications/application-1',
  );
});

it('opens saved links of the old pages on the matching tab', async () => {
  const { router } = hub('/association/membership-applications');
  await waitFor(() => expect(router.state.location.pathname).toBe('/association/memberships'));
  expect(router.state.location.search).toBe('?tab=applications');
  expect(await screen.findByRole('tab', { name: /Hồ sơ gia nhập/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

it('invites from the page header and lands on the invitations tab', async () => {
  const { user, router } = hub();
  await user.click(await screen.findByRole('button', { name: 'Mời doanh nghiệp' }));
  expect(router.state.location.search).toBe('?tab=invitations');
  expect(await screen.findByRole('dialog')).toHaveTextContent('Mời doanh nghiệp');
});

it('keeps one Members entry in the association menu', async () => {
  hub();
  await screen.findByRole('tablist', { name: 'Hội viên' });
  expect(screen.queryByRole('link', { name: 'Hồ sơ gia nhập' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Lời mời' })).not.toBeInTheDocument();
});
