import { screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const companyId = '11111111-1111-4111-8111-111111111111';
const tenantId = '22222222-2222-4222-8222-222222222222';
const registrationId = '33333333-3333-4333-8333-333333333333';
const api = '/company-membership/api/admin/companies';
const item = {
  companyId,
  displayName: 'Minh Phát',
  legalName: 'Công ty Minh Phát',
  taxId: '0123456789',
  status: 'ACTIVE',
  verifiedAt: '2026-10-14T00:00:00Z',
  activeMemberships: 2,
};
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    [`GET ${api}`]: () => ({
      status: 200,
      body: { items: [item], page: 1, pageSize: 20, total: 21 },
    }),
    [`GET ${api}/${companyId}`]: () => ({
      status: 200,
      body: {
        profile: {
          company: item,
          contacts: [{ companyContactId: 'contact', value: 'contact@example.test' }],
          representatives: [
            {
              representativeId: 'representative',
              fullNameSnapshot: 'Nguyễn An',
              accountId: 'hidden-account',
            },
          ],
          industries: [{ industryId: 'industry', name: 'Công nghệ' }],
          productsServices: [{ productServiceId: 'product', name: 'Phần mềm' }],
          capabilities: [{ capabilityId: 'capability', name: 'Thiết kế' }],
          markets: [{ companyMarketId: 'market', marketName: 'Việt Nam' }],
          visibilityPolicies: [],
        },
        registrationId,
        memberships: [{ membershipId: 'member', tenantId, status: 'ACTIVE' }],
      },
    }),
    [`GET /platform-tenant/api/admin/tenants/${tenantId}`]: () => ({
      status: 200,
      body: { tenantId, legalName: 'Hiệp hội Công nghệ', profile: null },
    }),
  });
});
function open(path: string, owner = false) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, {
    storage,
    accessContext: owner
      ? { status: 'resolved', role: 'BUSINESS_OWNER', scopeType: 'COMPANY', scopeId: companyId }
      : { status: 'resolved', role: 'SUPER_ADMIN', scopeType: 'PLATFORM', scopeId: null },
  });
}
it('exposes the SA directory in navigation and lists verified company facts', async () => {
  open('/admin/companies');
  expect(await screen.findByRole('cell', { name: 'Minh Phát' })).toBeVisible();
  expect(screen.getByRole('cell', { name: '0123456789' })).toBeVisible();
  expect(screen.getByRole('cell', { name: '2' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Xem Minh Phát' })).toHaveAttribute(
    'href',
    `/admin/companies/${companyId}`,
  );
  expect(screen.getAllByRole('link', { name: 'Doanh nghiệp đã duyệt' }).length).toBeGreaterThan(0);
});
it('sends name/tax search and status filters and resets pagination', async () => {
  const { user } = open('/admin/companies');
  await screen.findByRole('cell', { name: 'Minh Phát' });
  await user.click(screen.getByRole('button', { name: 'Sau' }));
  await waitFor(() => expect(screen.getByText('Trang 2 · 21 kết quả')).toBeVisible());
  await user.type(screen.getByLabelText('Tên doanh nghiệp hoặc mã số thuế'), 'minh');
  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'SUSPENDED');
  await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
  await waitFor(() => expect(screen.getByText('Trang 1 · 21 kết quả')).toBeVisible());
  const calls = vi
    .mocked(fetch)
    .mock.calls.map(([url]) => new URL(String(url), 'http://localhost'));
  expect(
    calls.some(
      (url) =>
        url.pathname === api &&
        url.searchParams.get('search') === 'minh' &&
        url.searchParams.get('status') === 'SUSPENDED' &&
        url.searchParams.get('page') === '1',
    ),
  ).toBe(true);
});
it('shows full profile, resolves association names, and links to approved evidence', async () => {
  open(`/admin/companies/${companyId}`);
  expect(await screen.findByText('contact@example.test')).toBeVisible();
  for (const value of ['Nguyễn An', 'Công nghệ', 'Phần mềm', 'Thiết kế', 'Việt Nam'])
    expect(screen.getByText(value)).toBeVisible();
  expect(await screen.findByRole('link', { name: 'Hiệp hội Công nghệ' })).toHaveAttribute(
    'href',
    `/admin/tenants/${tenantId}`,
  );
  expect(screen.getByRole('link', { name: 'Xem hồ sơ đăng ký và giấy tờ' })).toHaveAttribute(
    'href',
    `/admin/company-registrations/${registrationId}`,
  );
  expect(screen.queryByText('hidden-account')).not.toBeInTheDocument();
});
it('handles empty results without suggesting unverified companies are verified', async () => {
  server.on(`GET ${api}`, () => ({
    status: 200,
    body: { items: [], page: 1, pageSize: 20, total: 0 },
  }));
  open('/admin/companies');
  expect(await screen.findByText('Không có doanh nghiệp khớp bộ lọc.')).toBeVisible();
});
it('handles a company that is missing or not approved', async () => {
  server.on(`GET ${api}/${companyId}`, () => ({
    status: 404,
    body: { code: 'COMPANY_NOT_FOUND' },
  }));
  open(`/admin/companies/${companyId}`);
  expect(await screen.findByText('Doanh nghiệp không tồn tại hoặc chưa được duyệt.')).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Xem hồ sơ đăng ký và giấy tờ' }),
  ).not.toBeInTheDocument();
});
it('does not fetch the SA directory for a Business Owner', async () => {
  open('/admin/companies', true);
  expect(
    await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
  ).toBeVisible();
  expect(server.callsTo(`GET ${api}`)).toHaveLength(0);
});
