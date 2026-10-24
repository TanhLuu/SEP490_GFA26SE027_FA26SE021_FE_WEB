import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';

const tenant = '22222222-2222-4222-8222-222222222222';
const id = '33333333-3333-4333-8333-333333333333';
const ce = `/community-event/api/tenants/${tenant}`;
const billing = '/billing-payment/api/billing/invoices';
const permissions = [
  'COMMUNITY_CONTENT_READ',
  'COMMUNITY_CONTENT_MANAGE',
  'COMMUNITY_EVENT_READ',
  'COMMUNITY_EVENT_MANAGE',
  'COMMUNITY_SURVEY_READ',
  'COMMUNITY_SURVEY_MANAGE',
  'COMMUNITY_VOTING_READ',
  'COMMUNITY_VOTING_MANAGE',
  'iam.roles.read',
  'iam.roles.manage',
  'iam.role_assignments.read',
  'iam.role_assignments.manage',
];
function setup(custom = false) {
  const server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: {
        scopeType: 'TENANT',
        scopeId: tenant,
        roles: [
          {
            code: custom ? 'QUOTA_READER' : 'ASSOCIATION_ADMIN',
            type: custom ? 'CUSTOM' : 'SYSTEM',
          },
        ],
        permissions: custom ? ['TENANT_QUOTA_READ'] : permissions,
        mfaVerified: true,
      },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { server, storage };
}
function open(path: string, storage: ReturnType<typeof createMemoryStore>, custom = false) {
  return renderApp(path, {
    storage,
    accessContext: custom
      ? {
          status: 'resolved',
          role: 'CUSTOM',
          scopeType: 'TENANT',
          scopeId: tenant,
          permissions: ['TENANT_QUOTA_READ'],
        }
      : { status: 'resolved', role: 'ASSOCIATION_ADMIN', scopeType: 'TENANT', scopeId: tenant },
  });
}
const page = (items: unknown[], totalCount = items.length) => ({
  items,
  totalCount,
  page: 1,
  pageSize: 20,
});

it('renders management cards and the compact news table; status filters are sent to the same-tenant API', async () => {
  const { server, storage } = setup();
  const dates = {
    startsAt: '2026-11-01T02:00:00Z',
    endsAt: '2026-11-01T04:00:00Z',
    opensAt: null,
    closesAt: '2026-11-01T04:00:00Z',
  };
  server.on(`GET ${ce}/events`, (request) => ({
    status: 200,
    body: page([
      {
        ...dates,
        eventId: id,
        title: 'Kết nối doanh nghiệp',
        status: request.query.get('status') || 'OPEN',
        visibility: 'MEMBERS_ONLY',
        venueName: 'Hội trường hiệp hội',
        addressText: null,
        capacity: 10,
        registeredCount: 3,
        paymentRequired: false,
      },
    ]),
  }));
  server.on(`GET ${ce}/surveys`, (request) => ({
    status: 200,
    body: page([
      {
        ...dates,
        surveyId: id,
        tenantId: tenant,
        title: 'Khảo sát nhu cầu',
        anonymousResponse: true,
        questionCount: 4,
        status: request.query.get('status') || 'OPEN',
      },
    ]),
  }));
  server.on(`GET ${ce}/voting-sessions`, (request) => ({
    status: 200,
    body: page([
      {
        ...dates,
        votingSessionId: id,
        title: 'Biểu quyết điều lệ',
        status: request.query.get('status') || 'OPEN',
      },
    ]),
  }));
  server.on(`GET ${ce}/content/categories`, () => ({ status: 200, body: page([]) }));
  server.on(`GET ${ce}/articles`, (request) => ({
    status: 200,
    body: page([
      {
        articleId: id,
        tenantId: tenant,
        title: 'Thông báo hội viên',
        summary: 'Nội dung tóm tắt',
        categoryId: null,
        categoryName: 'Thông báo',
        publishedAt: null,
        createdAt: dates.startsAt,
        visibility: 'MEMBERS_ONLY',
        status: request.query.get('status') || 'DRAFT',
        version: 3,
      },
    ]),
  }));
  const app = open('/association/community/events', storage);
  const progress = await screen.findByRole('progressbar', { name: 'Đăng ký Kết nối doanh nghiệp' });
  expect(progress).toHaveAttribute('value', '3');
  expect(progress).toHaveAttribute('max', '10');
  expect(screen.getByText('30%')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Xem chi tiết' })).toHaveAttribute(
    'href',
    `/association/community/events/${id}`,
  );
  await app.user.click(
    within(screen.getByRole('group', { name: 'Trạng thái sự kiện' })).getByRole('button', {
      name: 'Bản nháp',
    }),
  );
  await waitFor(() =>
    expect(server.callsTo(`GET ${ce}/events`).at(-1)?.query.get('status')).toBe('DRAFT'),
  );
  expect(server.callsTo(`GET ${ce}/events`).at(-1)?.query.get('page')).toBe('1');
  await act(() => app.router.navigate('/association/community/surveys'));
  expect(await screen.findByRole('heading', { name: 'Khảo sát nhu cầu' })).toBeInTheDocument();
  await app.user.click(
    within(screen.getByRole('group', { name: 'Trạng thái khảo sát' })).getByRole('button', {
      name: 'Đã đóng',
    }),
  );
  await waitFor(() =>
    expect(server.callsTo(`GET ${ce}/surveys`).at(-1)?.query.get('status')).toBe('CLOSED'),
  );
  await act(() => app.router.navigate('/association/community/voting'));
  expect(await screen.findByRole('heading', { name: 'Biểu quyết điều lệ' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Xem chi tiết' })).toHaveAttribute(
    'href',
    `/association/community/voting/${id}`,
  );
  await app.user.click(
    within(screen.getByRole('group', { name: 'Trạng thái biểu quyết' })).getByRole('button', {
      name: 'Bản nháp',
    }),
  );
  await waitFor(() =>
    expect(server.callsTo(`GET ${ce}/voting-sessions`).at(-1)?.query.get('status')).toBe('DRAFT'),
  );
  await act(() => app.router.navigate('/association/community/content'));
  const news = await screen.findByRole('table', { name: 'Bài viết' });
  expect(within(news).getByText('Nội dung tóm tắt')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Soạn bài' })).toHaveAttribute(
    'href',
    '/association/community/content/new',
  );
  await app.user.click(
    within(screen.getByRole('group', { name: 'Trạng thái bài viết' })).getByRole('button', {
      name: 'Đã lưu trữ',
    }),
  );
  await waitFor(() =>
    expect(server.callsTo(`GET ${ce}/articles`).at(-1)?.query.get('status')).toBe('ARCHIVED'),
  );
});

it('shows server-wide fee totals and monthly collections independently from the paged overdue invoice list', async () => {
  const { server, storage } = setup();
  server.on(`GET ${billing}/overview`, (request) => ({
    status:
      request.query.get('iamScopeType') === 'TENANT' &&
      request.query.get('iamScopeId') === tenant &&
      request.query.get('tenantId') === tenant
        ? 200
        : 403,
    body: {
      invoiceCount: 42,
      paidCount: 20,
      overdueCount: 3,
      collectedAmount: 123000,
      evaluatedAt: '2026-10-24T00:00:00Z',
      months: Array.from({ length: 6 }, (_, index) => ({
        year: 2026,
        month: index + 5,
        amount: index * 1000,
      })),
    },
  }));
  server.on(`GET ${billing}`, () => ({
    status: 200,
    body: {
      items: [
        {
          invoiceId: id,
          invoiceNumber: 'INV-TEST',
          sourceType: 'MEMBERSHIP_FEE',
          payerId: id,
          companyName: 'Doanh nghiệp mẫu',
          totalAmount: 1000,
          paidAmount: 0,
          dueAt: '2026-10-01T00:00:00Z',
          status: 'ISSUED',
        },
      ],
      total: 30,
    },
  }));
  const app = open('/association/billing/reconciliation', storage);
  const overview = await screen.findByRole('region', { name: 'Tổng quan thu phí' });
  expect(app.router.state.location).toMatchObject({
    pathname: '/association/billing',
    search: '',
  });
  const financeTabs = within(screen.getByRole('navigation', { name: 'Tài chính hiệp hội' }));
  expect(financeTabs.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Hóa đơn thu phí',
    'Gói nền tảng & hạn mức',
    'Tài khoản nhận tiền',
  ]);
  await act(() => app.router.navigate('/association/billing?tab=reconciliation'));
  expect(financeTabs.getByRole('link', { name: 'Hóa đơn thu phí' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(await within(overview).findByText('42')).toBeInTheDocument();
  const overviewRequest = server.callsTo(`GET ${billing}/overview`).at(-1);
  expect(overviewRequest?.query.get('iamScopeType')).toBe('TENANT');
  expect(overviewRequest?.query.get('iamScopeId')).toBe(tenant);
  expect(overviewRequest?.query.get('tenantId')).toBe(tenant);
  expect(within(overview).getByRole('figure', { name: 'Thu phí theo tháng' })).toBeInTheDocument();
  const invoices = await screen.findByRole('table', { name: 'Hóa đơn của doanh nghiệp' });
  expect(within(invoices).getAllByRole('row')).toHaveLength(2);
  expect(
    server.requests.filter((request) =>
      request.path.startsWith('/billing-payment/api/billing/reconciliation'),
    ),
  ).toHaveLength(0);
  await app.user.click(
    within(screen.getByRole('group', { name: 'Trạng thái hóa đơn' })).getByRole('button', {
      name: 'Quá hạn',
    }),
  );
  await waitFor(() =>
    expect(server.callsTo(`GET ${billing}`).at(-1)?.query.get('overdueOnly')).toBe('true'),
  );
  const request = server.callsTo(`GET ${billing}`).at(-1);
  expect(request?.query.get('payerType')).toBe('COMPANY');
  expect(request?.query.get('tenantId')).toBe(tenant);
  expect(request?.query.get('status')).toBeNull();
  expect(within(overview).getByText('42')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Gói nền tảng & hạn mức' })).toHaveAttribute(
    'href',
    '/association/billing?tab=platform',
  );
  server.on(`GET ${billing}/${id}`, () => ({
    status: 200,
    body: {
      invoice: {
        invoiceId: id,
        invoiceNumber: 'INV-TEST',
        sourceType: 'MEMBERSHIP_FEE',
        status: 'PAID',
        payerType: 'COMPANY',
        payerId: id,
        totalAmount: 1000,
        paidAmount: 1000,
      },
      lines: [],
    },
  }));
  server.on(`GET ${billing}/${id}/transactions`, () => ({ status: 200, body: { items: [] } }));
  server.on(`GET ${billing}/${id}/receipts`, () => ({ status: 200, body: [] }));
  server.on(`GET ${billing}/${id}/payment-attempts`, () => ({
    status: 200,
    body: [
      {
        paymentIntentId: id,
        provider: 'PAYOS',
        providerReference: '123456',
        amount: 1000,
        status: 'SUCCEEDED',
        providerStatus: 'PAID',
        providerAmountPaid: 1000,
        createdAt: '2026-10-24T01:00:00Z',
      },
    ],
  }));
  const refresh = `POST /billing-payment/api/billing/payment-intents/${id}/refresh`;
  server.on(refresh, () => ({ status: 200, body: {} }));
  await act(() => app.router.navigate(`/association/billing/invoices/${id}`));
  await app.user.click(await screen.findByText('Thông tin đối chiếu PayOS'));
  expect(screen.getByText('Mã đơn PayOS')).toBeVisible();
  expect(screen.getByText('123456')).toBeVisible();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Tải lại giao dịch' })).toBeEnabled(),
  );
  const synchronized = server.callsTo(refresh).length;
  expect(synchronized).toBeGreaterThan(0);
  expect(server.callsTo(refresh).at(-1)?.query.get('iamScopeId')).toBe(tenant);
  await app.user.click(screen.getByRole('button', { name: 'Tải lại giao dịch' }));
  await waitFor(() => expect(server.callsTo(refresh).length).toBeGreaterThan(synchronized));
  await app.user.click(screen.getByRole('link', { name: 'Về Phí & thanh toán' }));
  expect(
    await screen.findByRole('table', { name: 'Hóa đơn của doanh nghiệp' }),
  ).toBeInTheDocument();
  const platform = `/platform-tenant/api/tenants/${tenant}`;
  server.on(`GET ${platform}/subscriptions/current`, () => ({ status: 404 }));
  server.on(`GET ${platform}/subscriptions`, () => ({
    status: 200,
    body: { items: [], totalPages: 1, page: 1, pageSize: 10, totalCount: 0 },
  }));
  server.on('GET /platform-tenant/api/platform/plans', () => ({ status: 200, body: [] }));
  server.on(`GET ${platform}/quotas`, () => ({ status: 200, body: { quotas: [] } }));
  server.on(`GET ${platform}/usage`, () => ({ status: 200, body: [] }));
  server.on(
    `GET /company-membership/api/association/tenants/${tenant}/memberships/quota-usage`,
    () => ({ status: 200, body: { active: 2, reserved: 1, usageValue: 3, limitValue: 10 } }),
  );
  server.on(`GET ${ce}/events/quota-usage`, () => ({
    status: 200,
    body: {
      usageValue: 1,
      limitValue: 5,
      periodStart: '2026-10-01T00:00:00Z',
      periodEnd: '2026-11-01T00:00:00Z',
    },
  }));
  await app.user.click(screen.getByRole('link', { name: 'Gói nền tảng & hạn mức' }));
  expect(await screen.findByRole('heading', { name: 'Gói đang sử dụng' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Hạn mức & mức sử dụng' })).toBeInTheDocument();
  expect(await screen.findByText(/2 đang hoạt động.*1 chờ thanh toán/)).toBeInTheDocument();
  expect(screen.queryByRole('table', { name: 'Hóa đơn của doanh nghiệp' })).not.toBeInTheDocument();
});

it('merges the role list into staff management while preserving the tenant-bound IAM role queries', async () => {
  const { server, storage } = setup();
  server.on('GET /iam/api/roles', () => ({
    status: 200,
    body: { items: [], totalCount: 0, page: 1, pageSize: 20 },
  }));
  server.on('GET /iam/api/staff-accounts', () => ({
    status: 200,
    body: { items: [], totalCount: 0, page: 1, pageSize: 20 },
  }));
  const app = open('/association/access/roles', storage);
  expect(await screen.findByRole('heading', { name: 'Nhân sự & phân quyền' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Tạo vai trò' })).toBeInTheDocument();
  expect(app.router.state.location).toMatchObject({
    pathname: '/association/access/staff',
    search: '?tab=roles',
  });
  await waitFor(() =>
    expect(server.callsTo('GET /iam/api/roles').at(-1)?.query.get('ownerScopeId')).toBe(tenant),
  );
  const tabs = within(screen.getByRole('navigation', { name: 'Nhân sự và phân quyền' }));
  await app.user.click(tabs.getByRole('link', { name: 'Nhân sự' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Thêm nhân sự' })).toBeEnabled());
  await waitFor(() =>
    expect(server.callsTo('GET /iam/api/staff-accounts').at(-1)?.query.get('targetScopeId')).toBe(
      tenant,
    ),
  );
  expect(
    server.requests.filter(
      (request) => request.method !== 'GET' && !request.path.endsWith('/refresh'),
    ),
  ).toHaveLength(0);
});

it('preserves quota-only staff access through the old usage URL without fetching subscriptions, invoices or PayOS', async () => {
  const { server, storage } = setup(true);
  let limit = 10;
  server.on(`GET /platform-tenant/api/tenants/${tenant}/quotas`, () => ({
    status: 200,
    body: {
      quotas: [
        {
          quotaId: id,
          name: 'Số hội viên',
          unit: 'hội viên',
          limitValue: limit,
          source: 'BASIC',
        },
      ],
    },
  }));
  const app = open('/association/usage', storage, true);
  expect(await screen.findByRole('table', { name: 'Hạn mức hiệu lực' })).toBeInTheDocument();
  expect(app.router.state.location).toMatchObject({
    pathname: '/association/billing',
    search: '?tab=platform',
    hash: '#usage',
  });
  expect(screen.queryByRole('link', { name: 'Hóa đơn thu phí' })).not.toBeInTheDocument();
  expect(
    server.requests.filter((request) => request.path.startsWith('/billing-payment/')),
  ).toHaveLength(0);
  expect(
    server.requests.filter(
      (request) => request.path.includes('/subscriptions') || request.path.endsWith('/usage'),
    ),
  ).toHaveLength(0);
  limit = 50;
  await app.user.click(screen.getByRole('button', { name: 'Tải lại hạn mức' }));
  expect(await screen.findByText('50 hội viên')).toBeInTheDocument();
  await act(() => app.router.navigate(`/association/billing/invoices/${id}`));
  expect(
    await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
  ).toBeInTheDocument();
  expect(
    server.requests.filter((request) => request.path.startsWith('/billing-payment/')),
  ).toHaveLength(0);
});
