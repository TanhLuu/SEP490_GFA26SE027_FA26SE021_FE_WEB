import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const company = '11111111-1111-4111-8111-111111111111';
const tenant = '22222222-2222-4222-8222-222222222222';
const other = '44444444-4444-4444-8444-444444444444';
const base = `/company-membership/api/companies/${company}`;
const billing = '/billing-payment/api/billing/invoices';
const b2b = `/b2b-networking/api/companies/${company}/b2b/connections`;
const community = (id: string, path: string) => `/community-event/api/tenants/${id}${path}`;
let server: ReturnType<typeof installIamServer>;
let members: Record<string, unknown>[];
let status: string;
const page = (items: unknown[], total = items.length) => ({
  items,
  total,
  totalCount: total,
  page: 1,
  pageSize: 3,
  totalPages: 1,
});
beforeEach(() => {
  window.localStorage.clear();
  members = [];
  status = 'ACTIVE';
  server = installIamServer({
    ...signedInHandlers(),
    [`GET ${base}`]: () => ({
      status: 200,
      body: {
        company: {
          companyId: company,
          displayName: 'Doanh nghiệp thử nghiệm',
          taxId: '1234567890',
          status,
        },
      },
    }),
    [`GET ${base}/memberships`]: () => ({ status: 200, body: page(members) }),
    [`GET ${base}/membership-applications`]: (request) => {
      expect(request.query.get('status')).toBe('DRAFT');
      return { status: 200, body: page([], 2) };
    },
    [`GET ${base}/membership-invitations`]: (request) => {
      expect(request.query.get('status')).toBe('PENDING');
      return { status: 200, body: page([], 3) };
    },
    [`GET ${billing}`]: (request) => {
      expect(request.query.get('status')).toBe('ISSUED');
      expect(request.query.get('iamScopeType')).toBe('COMPANY');
      expect(request.query.get('iamScopeId')).toBe(company);
      return {
        status: 200,
        body: page([
          {
            invoiceId: 'invoice',
            invoiceNumber: 'INV-CURRENT',
            sourceType: 'MEMBERSHIP_FEE',
            tenantId: tenant,
            totalAmount: 1140000,
          },
        ]),
      };
    },
    [`GET ${b2b}`]: (request) => {
      expect(request.query.get('direction')).toBe('INCOMING');
      expect(request.query.get('status')).toBe('PENDING');
      return { status: 200, body: page([], 4) };
    },
    'GET /platform-tenant/api/associations': () => ({
      status: 200,
      body: page([
        { tenantId: tenant, displayName: 'Hiệp hội A' },
        { tenantId: other, displayName: 'Hiệp hội B' },
      ]),
    }),
  });
  for (const id of [tenant, other]) {
    server.on(`GET /platform-tenant/api/associations/${id}/colors`, () => ({
      status: 200,
      body: { tenantId: id, displayName: id === tenant ? 'Hiệp hội A' : 'Hiệp hội B' },
    }));
    server.on(`GET ${community(id, '/content/feed')}`, () => ({
      status: 200,
      body: page([
        {
          articleId: `news-${id}`,
          tenantId: id,
          title: id === tenant ? 'Tin riêng hiệp hội A' : 'Tin riêng hiệp hội B',
          publishedAt: '2026-10-18T01:00:00Z',
          summary: 'Nội dung mới',
        },
      ]),
    }));
    for (const path of ['/events/available', '/surveys/available', '/voting-sessions/available']) {
      server.on(`GET ${community(id, path)}`, () => ({ status: 200, body: page([]) }));
    }
  }
});
function open() {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp('/business', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: company,
    },
  });
}
it('shows live tasks and useful entry actions even before joining an association', async () => {
  open();
  expect(await screen.findByText('Doanh nghiệp thử nghiệm')).toBeVisible();
  const tasks = screen.getByRole('region', { name: 'Việc cần theo dõi' });
  expect(await within(tasks).findByText('2')).toBeVisible();
  expect(await within(tasks).findByText('3')).toBeVisible();
  expect(await within(tasks).findByText('1')).toBeVisible();
  expect(
    await within(screen.getByRole('region', { name: 'Hiệp hội & gói của bạn' })).findByRole(
      'link',
      { name: 'Tìm hiệp hội để tham gia' },
    ),
  ).toHaveAttribute('href', '/business/membership-applications/new');
  expect(await screen.findByText('Có 4 yêu cầu kết nối đang chờ bạn phản hồi.')).toBeVisible();
  expect(screen.getByText('INV-CURRENT')).toBeVisible();
  expect(screen.getByText('1.140.000 đ')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Tải lại dữ liệu phiên' })).not.toBeInTheDocument();
  expect(
    server.requests.filter((request) => request.path.startsWith('/community-event/')),
  ).toHaveLength(0);
  expect(
    server.requests.filter(
      (request) => request.method !== 'GET' && !request.path.startsWith('/iam/'),
    ),
  ).toHaveLength(0);
});
it('keeps scoped community content separate and reloads it when switching associations', async () => {
  members = [
    { membershipId: 'member-a', tenantId: tenant, status: 'ACTIVE' },
    { membershipId: 'member-b', tenantId: other, status: 'ACTIVE' },
  ];
  const { user } = open();
  expect(await screen.findByText('Tin riêng hiệp hội A')).toBeVisible();
  expect(screen.queryByText('Tin riêng hiệp hội B')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Các hiệp hội của tôi/ }));
  await user.click(screen.getByRole('button', { name: /Hiệp hội B —/ }));
  expect(await screen.findByText('Tin riêng hiệp hội B')).toBeVisible();
  expect(screen.queryByText('Tin riêng hiệp hội A')).not.toBeInTheDocument();
  expect(screen.getByText('INV-CURRENT')).toBeVisible();
});
it('keeps working sections when Billing fails, does not show zero and can retry without reloading the page', async () => {
  server.on(`GET ${billing}`, () => ({ status: 503, body: { code: 'DATABASE_UNAVAILABLE' } }));
  const { user } = open();
  const pending = await screen.findByRole('region', { name: 'Đơn chờ thanh toán' });
  expect(await within(pending).findByRole('alert')).toBeVisible();
  expect(within(pending).queryByText('Bạn không có đơn chờ thanh toán.')).not.toBeInTheDocument();
  const tasks = screen.getByRole('region', { name: 'Việc cần theo dõi' });
  expect(within(tasks).getByText('—')).toBeVisible();
  expect(await screen.findByText('Có 4 yêu cầu kết nối đang chờ bạn phản hồi.')).toBeVisible();
  server.on(`GET ${billing}`, () => ({ status: 200, body: page([]) }));
  await user.click(within(pending).getByRole('button', { name: /Thử lại|Tải lại/ }));
  expect(await within(pending).findByText('Bạn không có đơn chờ thanh toán.')).toBeVisible();
});
it('does not load active-only services for a suspended company and retains transaction access', async () => {
  status = 'SUSPENDED';
  members = [{ membershipId: 'member-a', tenantId: tenant, status: 'ACTIVE' }];
  open();
  expect(
    await screen.findByText('Hoạt động sẽ mở lại khi doanh nghiệp được khôi phục.'),
  ).toBeVisible();
  expect(await screen.findByText('INV-CURRENT')).toBeVisible();
  await waitFor(() => expect(server.callsTo(`GET ${base}`).length).toBeGreaterThan(0));
  expect(server.callsTo(`GET ${b2b}`)).toHaveLength(0);
  expect(
    server.requests.filter((request) => request.path.startsWith('/community-event/')),
  ).toHaveLength(0);
});
