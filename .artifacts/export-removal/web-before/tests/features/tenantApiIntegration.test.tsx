import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AccessContext } from '@/core/auth';
import type { Subscription, TenantExportPackage } from '@/features/platform';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID, platformProblem } from '@tests/mocks/platformFixtures';

const P = `/platform-tenant/api/tenants/${TENANT_ID}`;
const ID = '66666666-6666-4666-8666-666666666666';
const PLAN = '44444444-4444-4444-8444-444444444444';
const VERSION = '33333333-3333-4333-8333-333333333333';
const QUOTA = '77777777-7777-4777-8777-777777777777';
const admin: AccessContext = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: TENANT_ID,
};
function staff(...permissions: string[]): AccessContext {
  return {
    status: 'resolved',
    role: 'CUSTOM',
    scopeType: 'TENANT',
    scopeId: TENANT_ID,
    permissions,
  };
}
function term(overrides: Partial<Subscription> = {}): Subscription {
  return {
    subscriptionId: ID,
    tenantId: TENANT_ID,
    planVersion: {
      planId: PLAN,
      planVersionId: VERSION,
      versionNo: 1,
      priceAmount: 500000,
      billingPeriod: 'MONTHLY',
    },
    status: 'ACTIVE',
    startsAt: '2020-01-01T00:00:00Z',
    endsAt: '2099-01-01T00:00:00Z',
    autoRenew: false,
    billingInvoiceId: ID,
    createdAt: '2020-01-01T00:00:00Z',
    updatedAt: '2020-01-01T00:00:00Z',
    operation: 'INITIAL',
    cancelAtPeriodEnd: false,
    cancellationReason: null,
    cancelledAt: null,
    paymentVerified: true,
    tenantOperational: true,
    ...overrides,
  };
}
function page(items: Subscription[], pageNumber = 1, totalPages = 1) {
  return { items, page: pageNumber, pageSize: 100, totalCount: items.length, totalPages };
}
const plans = [
  {
    planId: PLAN,
    code: 'STANDARD',
    name: 'Standard',
    status: 'ACTIVE',
    description: null,
    versions: [
      {
        planVersionId: VERSION,
        versionNo: 1,
        priceAmount: 500000,
        billingPeriod: 'MONTHLY',
        effectiveFrom: '2020-01-01T00:00:00Z',
        effectiveTo: null,
      },
    ],
  },
];
function setup(
  path: string,
  handlers: Parameters<typeof installIamServer>[0],
  context: AccessContext = admin,
) {
  const server = installIamServer({ ...signedInHandlers(), ...handlers });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { ...renderApp(path, { storage, accessContext: context }), server };
}
function requestedUrl() {
  const call = vi.mocked(fetch).mock.calls.at(-1);
  return new URL(String(call?.[0]), 'http://localhost');
}

describe('Tenant API screens and staff permissions', () => {
  it('lets profile readers view their tenant without a save action and lets writers save', async () => {
    const profile = {
      displayName: 'Association Alpha',
      shortName: null,
      description: null,
      websiteUrl: null,
      contactEmail: 'aa@example.test',
      contactPhone: null,
      addressText: null,
      updatedAt: '2026-01-01T00:00:00Z',
    };
    const app = setup(
      '/association/profile',
      { [`GET ${P}/profile`]: () => ({ status: 200, body: profile }) },
      staff('TENANT_PROFILE_READ'),
    );
    expect(await screen.findByDisplayValue('Association Alpha')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Lưu hồ sơ' })).not.toBeInTheDocument();
    expect(app.server.callsTo(`PUT ${P}/profile`)).toHaveLength(0);
    app.unmount();
    const writer = setup(
      '/association/profile',
      {
        [`GET ${P}/profile`]: () => ({ status: 200, body: profile }),
        [`PUT ${P}/profile`]: (request) => ({
          status: 200,
          body: { ...(request.body as object), updatedAt: profile.updatedAt },
        }),
      },
      staff('TENANT_PROFILE_READ', 'TENANT_PROFILE_UPDATE'),
    );
    await writer.user.clear(await screen.findByDisplayValue('Association Alpha'));
    await writer.user.type(screen.getByLabelText(/Tên hiển thị/), 'Association Beta');
    await writer.user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }));
    await waitFor(() => expect(writer.server.callsTo(`PUT ${P}/profile`)).toHaveLength(1));
    expect(writer.server.callsTo(`PUT ${P}/profile`)[0]?.body).toMatchObject({
      displayName: 'Association Beta',
    });
  });

  it('denies a direct tenant screen URL before any service call without its read permission', async () => {
    const { server } = setup('/association/subscription/' + ID, {}, staff('TENANT_PROFILE_READ'));
    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
    ).toBeInTheDocument();
    expect(server.requests.filter((r) => r.path.startsWith(P))).toHaveLength(0);
  });

  it('loads direct subscription details inside the signed-in tenant for a read-only staff member', async () => {
    const { server } = setup(
      '/association/subscription/' + ID,
      {
        [`GET ${P}/subscriptions/${ID}`]: () => ({
          status: 200,
          body: term({ cancellationReason: 'Customer request' }),
        }),
      },
      staff('TENANT_SUBSCRIPTION_READ'),
    );
    expect(await screen.findByText('Customer request')).toBeInTheDocument();
    expect(server.callsTo(`GET ${P}/subscriptions/${ID}`)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Gia hạn' })).not.toBeInTheDocument();
    expect(server.requests.filter((r) => r.path.startsWith('/billing-payment/'))).toHaveLength(0);
  });

  it.each([403, 404])(
    'handles subscription detail API %s without showing previous detail',
    async (status) => {
      setup('/association/subscription/' + ID, {
        [`GET ${P}/subscriptions/${ID}`]: () => platformProblem(status),
      });
      expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
      expect(screen.queryByText(ID)).not.toBeInTheDocument();
    },
  );

  it('loads export metadata from the list link without inventing a download endpoint', async () => {
    const data: TenantExportPackage = {
      exportPackageId: ID,
      tenantId: TENANT_ID,
      requestedByAccountId: ID,
      status: 'READY',
      objectAvailable: true,
      objectKey: 'exports/private',
      manifestChecksumSha256: 'abc',
      recordCount: 42,
      generatedAt: '2026-01-01T00:00:00Z',
      expiresAt: '2099-01-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
    };
    const { user, server } = setup(
      '/association/export',
      {
        [`GET ${P}/exports`]: () => ({ status: 200, body: [data] }),
        [`GET ${P}/exports/${ID}`]: () => ({ status: 200, body: data }),
      },
      staff('TENANT_EXPORT_READ'),
    );
    const table = await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: 'Yêu cầu xuất dữ liệu' })).not.toBeInTheDocument();
    await user.click(within(table).getByRole('link'));
    expect(
      await screen.findByRole('heading', { name: 'Chi tiết yêu cầu xuất dữ liệu' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(server.callsTo(`GET ${P}/exports/${ID}`)).toHaveLength(1);
    expect(screen.queryByRole('link', { name: /Tải/ })).not.toBeInTheDocument();
    expect(screen.queryByText('exports/private')).not.toBeInTheDocument();
  });

  it('keeps general settings read-only without feature-configure/update permissions', async () => {
    const { server } = setup(
      '/association/settings',
      {
        [`GET ${P}/settings`]: () => ({
          status: 200,
          body: [
            {
              tenantSettingId: ID,
              settingKey: 'notice',
              settingValue: 'Configured',
              valueType: 'STRING',
              updatedAt: '2026-01-01T00:00:00Z',
            },
          ],
        }),
      },
      staff('TENANT_SETTING_READ'),
    );
    expect(await screen.findByText('Configured')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu cấu hình' })).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${P}/feature-settings`)).toHaveLength(0);
  });

  it('loads the feature panel alone for staff permitted to configure features', async () => {
    const { server } = setup(
      '/association/settings',
      {
        [`GET ${P}/feature-settings`]: () => ({
          status: 200,
          body: {
            tenantId: TENANT_ID,
            tenantOperational: true,
            evaluatedAt: '2026-01-01T00:00:00Z',
            features: [],
          },
        }),
      },
      staff('TENANT_FEATURE_CONFIGURE'),
    );
    expect(
      await screen.findByText('Gói hiện tại không khai báo tính năng nào.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`GET ${P}/settings`)).toHaveLength(0);
  });

  it('shows support details but not cancel/create actions to a support reader', async () => {
    const { server } = setup(
      '/association/support/' + ID,
      {
        [`GET ${P}/support-requests/${ID}`]: () => ({
          status: 200,
          body: {
            supportRequestId: ID,
            tenantId: TENANT_ID,
            requesterAccountId: ID,
            category: 'Billing',
            subject: 'Help with invoice',
            description: 'Need clarification',
            status: 'OPEN',
            createdAt: '2026-01-01T00:00:00Z',
            resolvedAt: null,
            accessGrants: [],
          },
        }),
      },
      staff('TENANT_SUPPORT_READ'),
    );
    expect(await screen.findByRole('heading', { name: 'Help with invoice' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy yêu cầu' })).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${P}/support-requests/${ID}/cancel`)).toHaveLength(0);
  });
});

describe('Subscription recovery across history pages', () => {
  it('finds a pending term on another UUID history page, exposes payment and blocks another purchase', async () => {
    const pending = term({
      subscriptionId: '88888888-8888-4888-8888-888888888888',
      status: 'PENDING_PAYMENT',
      operation: 'RENEW',
      paymentVerified: false,
      tenantOperational: false,
    });
    const pages: string[] = [];
    const { server } = setup('/association/subscription', {
      [`GET ${P}/subscriptions/current`]: () => ({ status: 200, body: term() }),
      [`GET ${P}/subscriptions`]: () => {
        const q = requestedUrl().searchParams;
        pages.push(q.toString());
        return {
          status: 200,
          body:
            q.get('pageSize') === '100' && q.get('page') === '2'
              ? page([pending], 2, 2)
              : page([term()], 1, 2),
        };
      },
      'GET /platform-tenant/api/platform/plans': () => ({ status: 200, body: plans }),
      'GET /billing-payment/api/billing/invoices': () => ({
        status: 200,
        body: { items: [], page: 1, pageSize: 50, totalPages: 0, totalCount: 0 },
      }),
    });
    expect(
      await screen.findByRole('heading', { name: 'Kỳ chờ thanh toán: gia hạn' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gia hạn' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Đổi gói' })).toBeDisabled();
    expect(pages.some((q) => new URLSearchParams(q).get('page') === '2')).toBe(true);
    expect(server.callsTo('GET /billing-payment/api/billing/invoices')).toHaveLength(1);
  });

  it('keeps change-plan disabled after expiry while renewing the most recently completed plan', async () => {
    const expired = term({
      status: 'EXPIRED',
      endsAt: '2025-01-01T00:00:00Z',
      tenantOperational: false,
    });
    const { user, server } = setup('/association/subscription', {
      [`GET ${P}/subscriptions/current`]: () => platformProblem(404),
      [`GET ${P}/subscriptions`]: () => ({ status: 200, body: page([expired]) }),
      'GET /platform-tenant/api/platform/plans': () => ({ status: 200, body: plans }),
      [`POST ${P}/subscriptions/renew`]: () => ({
        status: 201,
        body: { subscription: expired, warnings: [] },
      }),
    });
    const renew = await screen.findByRole('button', { name: 'Gia hạn' });
    await waitFor(() => expect(renew).not.toBeDisabled());
    expect(screen.getByRole('button', { name: 'Đổi gói' })).toBeDisabled();
    await user.click(renew);
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getByRole('combobox'), VERSION);
    await user.click(within(dialog).getByRole('button', { name: 'Tạo kỳ gia hạn' }));
    await waitFor(() => expect(server.callsTo(`POST ${P}/subscriptions/renew`)).toHaveLength(1));
    expect(server.callsTo(`POST ${P}/subscriptions/renew`)[0]?.body).toEqual({
      targetPlanVersionId: VERSION,
    });
  });

  it('disables subscription mutations when complete history cannot be loaded', async () => {
    const { server } = setup('/association/subscription', {
      [`GET ${P}/subscriptions/current`]: () => ({ status: 200, body: term() }),
      [`GET ${P}/subscriptions`]: () => platformProblem(503),
      'GET /platform-tenant/api/platform/plans': () => ({ status: 200, body: plans }),
    });
    await screen.findAllByRole('button', { name: 'Thử lại' });
    expect(screen.getByRole('button', { name: 'Gia hạn' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Đổi gói' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hủy khi hết kỳ' })).toBeDisabled();
    expect(server.requests.filter((r) => r.path.startsWith('/billing-payment/'))).toHaveLength(0);
  });
});

it('submits usage quota/time filters as UTC query values, validates order and clears them', async () => {
  const queries: URLSearchParams[] = [];
  const { user } = setup(
    '/association/usage',
    {
      [`GET ${P}/usage`]: () => {
        queries.push(requestedUrl().searchParams);
        return { status: 200, body: [] };
      },
      [`GET ${P}/quotas`]: () => ({
        status: 200,
        body: {
          tenantId: TENANT_ID,
          tenantOperational: true,
          evaluatedAt: '2026-01-01T00:00:00Z',
          quotas: [
            {
              quotaId: QUOTA,
              code: 'ACTIVE_MEMBERS',
              name: 'Members',
              unit: 'members',
              limitValue: 100,
              source: 'PLAN',
              overrideId: null,
              effectiveFrom: null,
              effectiveTo: null,
            },
          ],
        },
      }),
    },
    staff('TENANT_USAGE_READ', 'TENANT_QUOTA_READ'),
  );
  await screen.findByRole('option', { name: 'Members' });
  await user.selectOptions(screen.getByLabelText('Hạn mức'), QUOTA);
  const start = screen.getByLabelText('Từ thời điểm');
  const end = screen.getByLabelText('Đến thời điểm');
  // datetime-local keyboard support differs in jsdom; fire real input change events.
  const { fireEvent } = await import('@testing-library/react');
  fireEvent.change(start, { target: { value: '2026-01-02T00:00' } });
  fireEvent.change(end, { target: { value: '2026-01-01T00:00' } });
  await user.click(screen.getByRole('button', { name: 'Lọc mức sử dụng' }));
  expect(
    await screen.findByText('Thời điểm kết thúc phải sau thời điểm bắt đầu.'),
  ).toBeInTheDocument();
  const count = queries.length;
  fireEvent.change(end, { target: { value: '2026-02-01T00:00' } });
  await user.click(screen.getByRole('button', { name: 'Lọc mức sử dụng' }));
  await waitFor(() => expect(queries.length).toBeGreaterThan(count));
  expect(queries.at(-1)?.get('quotaId')).toBe(QUOTA);
  expect(queries.at(-1)?.get('periodStart')).toBe(new Date('2026-01-02T00:00').toISOString());
  expect(queries.at(-1)?.get('periodEnd')).toBe(new Date('2026-02-01T00:00').toISOString());
  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
  await waitFor(() => expect(queries.at(-1)?.has('quotaId')).toBe(false));
});
