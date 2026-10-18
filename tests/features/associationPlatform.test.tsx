import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { AccessContext } from '@/core/auth';
import { createIamAccessContextResolver } from '@/core/auth';
import { iamSessionApi } from '@/core/auth/iamSessionApi';
import { registerAuthBridge } from '@/core/api';
import { TermPayment } from '@/features/subscription/components/TermPayment';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import {
  initialInvoice,
  platformProblem,
  REGISTRATION_ID,
  registration,
  TENANT_ID,
  tenantDetail,
} from '@tests/mocks/platformFixtures';

const P = '/platform-tenant';
const SUPER_ADMIN: AccessContext = {
  status: 'resolved',
  role: 'SUPER_ADMIN',
  scopeType: 'PLATFORM',
  scopeId: null,
};
const ASSOCIATION_ADMIN: AccessContext = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: TENANT_ID,
};

function start(
  path: string,
  handlers: Parameters<typeof installIamServer>[0],
  accessContext?: AccessContext,
) {
  const server = installIamServer({
    ...signedInHandlers(),
    'GET /billing-payment/api/billing/platform-payment-channel': () => ({
      status: 200,
      body: { available: true, providerCode: 'PAYOS', displayName: 'PayOS' },
    }),
    ...handlers,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  const view = renderApp(path, {
    storage,
    accessContext: accessContext ?? { status: 'unresolved' },
  });
  return { ...view, server };
}

describe('Association applicant', () => {
  it('refreshes an initial callback through owned registration before an AA tenant grant exists', async () => {
    const intentId = '77777777-7777-4777-8777-777777777777';
    let paid = false;
    const { server } = start(
      `/payment/cancel?registrationId=${REGISTRATION_ID}&paymentIntentId=${intentId}`,
      {
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
          status: 200,
          body: registration({ status: 'ESTABLISHED', approvedTenantId: TENANT_ID }),
        }),
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
          () => ({ status: 200, body: initialInvoice(paid ? 'PAID' : 'ISSUED') }),
        [`POST ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents/${intentId}/refresh`]:
          () => {
            paid = true;
            return { status: 200, body: { paymentIntentId: intentId, status: 'SUCCEEDED' } };
          },
      },
      { status: 'onboarding', role: 'ASSOCIATION_ADMIN' },
    );
    expect(await screen.findByText('Khởi tạo hiệp hội')).toBeInTheDocument();
    expect(
      server.callsTo(
        `POST ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents/${intentId}/refresh`,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      server.requests.some((r) =>
        r.path.startsWith('/billing-payment/api/billing/payment-intents/'),
      ),
    ).toBe(false);
  });
  it('initial checkout displays PayOS selected by SA from backend metadata', async () => {
    start(`/association-registration/${REGISTRATION_ID}/payment`, {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration({ status: 'ESTABLISHED', approvedTenantId: TENANT_ID }),
      }),
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
        () => ({ status: 200, body: initialInvoice() }),
      'GET /billing-payment/api/billing/platform-payment-channel': () => ({
        status: 200,
        body: { available: true, providerCode: 'PAYOS', displayName: 'PayOS' },
      }),
    });
    expect(await screen.findByRole('button', { name: 'Thanh toán qua PayOS' })).toBeEnabled();
    expect(screen.getByText('PayOS', { selector: 'strong' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Thanh toán qua Unsupported gateway' }),
    ).not.toBeInTheDocument();
  });
  it('initial checkout cannot start a new payment when SA has no active channel', async () => {
    const { server } = start(`/association-registration/${REGISTRATION_ID}/payment`, {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration({ status: 'ESTABLISHED', approvedTenantId: TENANT_ID }),
      }),
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
        () => ({ status: 200, body: initialInvoice() }),
      'GET /billing-payment/api/billing/platform-payment-channel': () => ({
        status: 200,
        body: { available: false, providerCode: null, displayName: null },
      }),
    });
    expect(await screen.findByText(/Nền tảng chưa bật kênh nhận tiền/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Thanh toán gói' })).toBeDisabled();
    expect(
      server.callsTo(
        `POST ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents`,
      ),
    ).toHaveLength(0);
  });
  it('renewal checkout reads platform PayOS metadata without asking for AA merchant keys', async () => {
    const server = installIamServer({
      'GET /billing-payment/api/billing/platform-payment-channel': () => ({
        status: 200,
        body: { available: true, providerCode: 'PAYOS', displayName: 'PayOS' },
      }),
      'GET /billing-payment/api/billing/invoices': () => ({
        status: 200,
        body: { items: [initialInvoice().invoice], pageNumber: 1, pageSize: 50, total: 1 },
      }),
    });
    registerAuthBridge({
      getAccessToken: () => 'test-access',
      refreshAccessToken: async () => 'test-access',
      onAuthenticationLost: () => {},
    });
    try {
      render(
        <MemoryRouter>
          <TermPayment tenantId={TENANT_ID} subscriptionId={REGISTRATION_ID} onSettled={() => {}} />
        </MemoryRouter>,
      );
      expect(await screen.findByRole('button', { name: 'Thanh toán qua PayOS' })).toBeEnabled();
      expect(screen.queryByLabelText(/API Key/)).not.toBeInTheDocument();
      expect(
        server.callsTo('GET /billing-payment/api/billing/platform-payment-channel'),
      ).toHaveLength(1);
    } finally {
      registerAuthBridge(null);
    }
  });

  it('blocks applicant self-registration and shows that only Super Admin may establish an association', async () => {
    const { server } = start(`/association-registration/${REGISTRATION_ID}`, {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration(),
      }),
      [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [] }),
    });
    expect(
      await screen.findByText(
        'Chỉ hiệp hội đã được Super Admin tạo mới được đăng ký gói. Liên hệ quản trị nền tảng.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi xét duyệt' })).not.toBeInTheDocument();
    expect(
      server.callsTo(`POST ${P}/api/association-registrations/${REGISTRATION_ID}/submit`),
    ).toHaveLength(0);
  });

  it('reuses the same clientRequestId after a lost payment response and never marks paid locally', async () => {
    const scheduledPolls: Array<() => void> = [];
    const setTimeout = globalThis.setTimeout.bind(globalThis);
    vi.spyOn(window, 'setTimeout').mockImplementation((handler, timeout, ...args) => {
      if (timeout === 5000 && typeof handler === 'function') {
        scheduledPolls.push(() => handler(...args));
        return setTimeout(() => {}, 0);
      }
      return setTimeout(handler, timeout, ...args);
    });
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    let launches = 0;
    const { user, server } = start(`/association-registration/${REGISTRATION_ID}/payment`, {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration({ status: 'ESTABLISHED', approvedTenantId: TENANT_ID }),
      }),
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
        () => ({
          status: 200,
          body: initialInvoice('ISSUED'),
        }),
      [`POST ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents`]:
        () => {
          launches += 1;
          if (launches === 1) return { status: 502 };
          return {
            status: 200,
            body: {
              intent: {
                paymentIntentId: '77777777-7777-4777-8777-777777777777',
                invoiceId: initialInvoice().invoice.invoiceId,
                clientRequestId: 'echo',
                requestedAmount: 500000,
                status: 'PENDING',
                providerReference: null,
                createdAt: '2026-10-03T08:00:00Z',
                updatedAt: '2026-10-03T08:00:00Z',
              },
              payUrl: 'https://pay.payos.vn/web/abc',
            },
          };
        },
    });

    await user.click(await screen.findByRole('button', { name: 'Thanh toán qua PayOS' }));
    expect(
      await screen.findByText(/Chưa xác định được kết quả khởi tạo thanh toán/),
    ).toBeInTheDocument();
    // The invoice is still unpaid: the page shows the pending state, not a success.
    expect(screen.getByText('Đang chờ xác nhận thanh toán')).toBeInTheDocument();
    expect(screen.queryByText('Khởi tạo hiệp hội')).not.toBeInTheDocument();

    // After the fast phase, keep the unpaid attempt and continue slower synchronization.
    for (let count = 0; count < 12; count += 1) {
      const poll = scheduledPolls.shift();
      if (!poll) throw new Error('Expected an invoice poll');
      await act(async () => poll());
    }
    expect(
      await screen.findByText(/Trang tự động đồng bộ với PayOS khi đang mở/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Bắt đầu lần thanh toán mới' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.payos.vn/web/abc'));

    const bodies = server
      .callsTo(
        `POST ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents`,
      )
      .map((request) => request.body as { clientRequestId: string });
    expect(bodies).toHaveLength(2);
    expect(bodies[0]?.clientRequestId).toBe(bodies[1]?.clientRequestId);
    expect(Object.keys(bodies[0] ?? {})).toEqual(['clientRequestId', 'returnOrigin', 'returnPath']);
  });

  it.each(['initial', 'renewal'] as const)(
    'does not launch a %s payment when its request ID cannot be persisted',
    async (kind) => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage disabled', 'SecurityError');
      });
      const route =
        kind === 'initial'
          ? `${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents`
          : `/billing-payment/api/billing/invoices/${initialInvoice().invoice.invoiceId}/payment-intents`;
      let user;
      let server;
      if (kind === 'initial') {
        const view = start(`/association-registration/${REGISTRATION_ID}/payment`, {
          [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
            status: 200,
            body: registration({ status: 'ESTABLISHED', approvedTenantId: TENANT_ID }),
          }),
          [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
            () => ({ status: 200, body: initialInvoice('ISSUED') }),
        });
        user = view.user;
        server = view.server;
      } else {
        server = installIamServer({
          'GET /billing-payment/api/billing/platform-payment-channel': () => ({
            status: 200,
            body: { available: true, providerCode: 'PAYOS', displayName: 'PayOS' },
          }),
          'GET /billing-payment/api/billing/invoices': () => ({
            status: 200,
            body: {
              items: [initialInvoice('ISSUED').invoice],
              pageNumber: 1,
              pageSize: 50,
              total: 1,
            },
          }),
        });
        registerAuthBridge({
          getAccessToken: () => 'test-access',
          refreshAccessToken: async () => 'test-access',
          onAuthenticationLost: () => {},
        });
        render(
          <MemoryRouter>
            <TermPayment
              tenantId={TENANT_ID}
              subscriptionId={REGISTRATION_ID}
              onSettled={() => {}}
            />
          </MemoryRouter>,
        );
        user = userEvent.setup();
      }
      try {
        await user.click(await screen.findByRole('button', { name: 'Thanh toán qua PayOS' }));
        expect(await screen.findByText(/Không thể lưu mã yêu cầu thanh toán/)).toBeInTheDocument();
        expect(server.callsTo(`POST ${route}`)).toHaveLength(0);
      } finally {
        if (kind === 'renewal') registerAuthBridge(null);
      }
    },
  );
});

describe('SUPER_ADMIN review and administration', () => {
  it.each([
    '/admin/association-registrations',
    `/admin/association-registrations/${REGISTRATION_ID}`,
  ])(
    'redirects obsolete review URL %s to association management without calling review APIs',
    async (route) => {
      const { server } = start(
        route,
        {
          [`GET ${P}/api/admin/tenants`]: () => ({
            status: 200,
            body: { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 },
          }),
        },
        SUPER_ADMIN,
      );
      expect(await screen.findByRole('heading', { name: 'Quản lý Hiệp hội' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Hồ sơ đăng ký' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Phê duyệt' })).not.toBeInTheDocument();
      expect(
        server.callsTo(`GET ${P}/api/admin/association-registrations/${REGISTRATION_ID}`),
      ).toHaveLength(0);
      expect(server.callsTo(`GET ${P}/api/admin/association-registrations`)).toHaveLength(0);
    },
  );

  it('offers only valid lifecycle actions and submits without a reason', async () => {
    const { user, server } = start(
      `/admin/tenants/${TENANT_ID}`,
      {
        [`POST ${P}/api/admin/tenants/${TENANT_ID}/start-closing`]: () => ({
          status: 200,
          body: { tenantId: TENANT_ID, status: 'CLOSING' },
        }),
        [`GET ${P}/api/admin/tenants/${TENANT_ID}`]: () => ({
          status: 200,
          body: tenantDetail({ status: 'ACTIVE' }),
        }),
        [`GET ${P}/api/admin/tenants/${TENANT_ID}/subscriptions`]: () => ({
          status: 200,
          body: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 },
        }),
        [`GET /billing-payment/api/billing/invoices`]: () => ({
          status: 200,
          body: { items: [], pageNumber: 1, pageSize: 50, total: 0 },
        }),
      },
      SUPER_ADMIN,
    );

    expect(await screen.findByRole('button', { name: 'Bắt đầu đóng' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bắt đầu đóng' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kích hoạt lại' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đóng hiệp hội' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Gói dịch vụ & Hóa đơn' }));
    await waitFor(() =>
      expect(server.callsTo('GET /billing-payment/api/billing/invoices')).toHaveLength(1),
    );
    expect(screen.queryByRole('heading', { name: 'Điều chỉnh tính năng' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Điều chỉnh hạn mức' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm điều chỉnh' })).not.toBeInTheDocument();
    expect(screen.queryByText('Múi giờ')).not.toBeInTheDocument();
    expect(screen.queryByText('Ngôn ngữ')).not.toBeInTheDocument();
    for (const resource of ['feature-overrides', 'quota-overrides']) {
      expect(server.callsTo(`GET ${P}/api/admin/tenants/${TENANT_ID}/${resource}`)).toHaveLength(0);
    }
    for (const resource of ['features', 'quotas']) {
      expect(server.callsTo(`GET ${P}/api/admin/platform/${resource}`)).toHaveLength(0);
    }

    await user.click(screen.getByRole('button', { name: 'Bắt đầu đóng' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Bắt đầu đóng' }));
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/start-closing`)).toHaveLength(
        1,
      ),
    );
    expect(
      server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/start-closing`)[0]?.body,
    ).toBeUndefined();
  });
});

describe('closed association recovery', () => {
  it.each([false, true])(
    'reopens CLOSED without a term check and handles concurrent status conflicts (%s)',
    async (conflict) => {
      let status: 'CLOSED' | 'ACTIVE' = 'CLOSED';
      const { user, server } = start(
        `/admin/tenants/${TENANT_ID}`,
        {
          [`GET ${P}/api/admin/tenants/${TENANT_ID}`]: () => ({
            status: 200,
            body: tenantDetail({ status }),
          }),
          [`GET ${P}/api/admin/tenants/${TENANT_ID}/subscriptions`]: () => ({
            status: 200,
            body: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 },
          }),
          ['GET /billing-payment/api/billing/invoices']: () => ({
            status: 200,
            body: { items: [], pageNumber: 1, pageSize: 50, total: 0 },
          }),
          [`POST ${P}/api/admin/tenants/${TENANT_ID}/reactivate`]: () => {
            if (conflict) return platformProblem(409);
            status = 'ACTIVE';
            return {
              status: 200,
              body: { tenantId: TENANT_ID, status, closedAt: null, wasAlreadyApplied: false },
            };
          },
        },
        SUPER_ADMIN,
      );
      await user.click(await screen.findByRole('button', { name: 'Kích hoạt lại' }));
      expect(screen.queryByRole('button', { name: 'Bắt đầu đóng' })).not.toBeInTheDocument();
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Kích hoạt lại' }));
      await waitFor(() =>
        expect(server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/reactivate`)).toHaveLength(
          1,
        ),
      );
      expect(
        server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/reactivate`)[0]?.body,
      ).toBeUndefined();
      if (conflict) {
        expect(await screen.findByText(/Không thể kích hoạt lại/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Kích hoạt lại' })).toBeInTheDocument();
      } else {
        expect(await screen.findByRole('button', { name: 'Bắt đầu đóng' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Kích hoạt lại' })).not.toBeInTheDocument();
      }
    },
  );
});

describe('ASSOCIATION_ADMIN workspace', () => {
  it('explains the operational gate instead of failing when no active subscription exists', async () => {
    start(
      '/association/profile',
      { [`GET ${P}/api/tenants/${TENANT_ID}/profile`]: () => platformProblem(403) },
      ASSOCIATION_ADMIN,
    );

    expect(await screen.findByText('Không gian làm việc chưa khả dụng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem gói & thanh toán' })).toHaveAttribute(
      'href',
      '/association/subscription',
    );
  });

  it('resolves ASSOCIATION_ADMIN only when IAM confirms the candidate tenant', async () => {
    const confirmed = vi.fn(async () => ({
      scopeType: 'TENANT' as const,
      scopeId: TENANT_ID,
      roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
      permissions: [],
      mfaVerified: true,
    }));
    const api = {
      ...iamSessionApi,
      getMyEffectivePermissions: vi.fn(async (scopeType: string) =>
        scopeType === 'PLATFORM'
          ? {
              scopeType: 'PLATFORM' as const,
              scopeId: null,
              roles: [],
              permissions: [],
              mfaVerified: true,
            }
          : confirmed(),
      ),
    };

    const resolved = await createIamAccessContextResolver(api, [
      async () => [{ scopeType: 'TENANT', scopeId: TENANT_ID }],
    ])();
    expect(resolved).toEqual(ASSOCIATION_ADMIN);

    confirmed.mockResolvedValueOnce({
      scopeType: 'TENANT',
      scopeId: TENANT_ID,
      roles: [],
      permissions: [],
      mfaVerified: true,
    });
    const denied = await createIamAccessContextResolver(api, [
      async () => [{ scopeType: 'TENANT', scopeId: TENANT_ID }],
    ])();
    expect(denied).toEqual({ status: 'unresolved' });
  });
});

describe('Expired subscription recovery', () => {
  it('loads a completed EXPIRED term and submits renewal without a current subscription', async () => {
    const planId = '44444444-4444-4444-8444-444444444444';
    const versionId = '33333333-3333-4333-8333-333333333333';
    const term = {
      subscriptionId: '55555555-5555-4555-8555-555555555555',
      tenantId: TENANT_ID,
      planVersion: {
        planId,
        planVersionId: versionId,
        versionNo: 1,
        priceAmount: 500000,
        billingPeriod: 'MONTHLY',
      },
      status: 'EXPIRED',
      startsAt: '2025-01-01T00:00:00Z',
      endsAt: '2025-02-01T00:00:00Z',
      operation: 'INITIAL',
      billingInvoiceId: null,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      paymentVerified: true,
      tenantOperational: false,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-02-01T00:00:00Z',
    };
    const { user, server } = start(
      '/association/subscription',
      {
        [`GET ${P}/api/tenants/${TENANT_ID}/subscriptions/current`]: () => platformProblem(404),
        [`GET ${P}/api/tenants/${TENANT_ID}/subscriptions`]: () => ({
          status: 200,
          body: { items: [term], page: 1, pageSize: 100, totalCount: 1, totalPages: 1 },
        }),
        [`GET ${P}/api/platform/plans`]: () => ({
          status: 200,
          body: [
            {
              planId,
              code: 'STANDARD',
              name: 'Standard',
              status: 'ACTIVE',
              description: null,
              versions: [
                {
                  planVersionId: versionId,
                  versionNo: 1,
                  priceAmount: 500000,
                  billingPeriod: 'MONTHLY',
                  effectiveFrom: '2025-01-01T00:00:00Z',
                  effectiveTo: null,
                },
              ],
            },
          ],
        }),
        [`POST ${P}/api/tenants/${TENANT_ID}/subscriptions/renew`]: () => ({
          status: 201,
          body: {
            subscription: { ...term, status: 'PENDING_PAYMENT', paymentVerified: false },
            warnings: [],
          },
        }),
      },
      ASSOCIATION_ADMIN,
    );
    const renew = await screen.findByRole('button', { name: 'Gia hạn' });
    await waitFor(() => expect(renew).not.toBeDisabled());
    await user.click(renew);
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByRole('combobox'), versionId);
    await user.click(within(dialog).getByRole('button', { name: 'Tạo kỳ gia hạn' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${P}/api/tenants/${TENANT_ID}/subscriptions/renew`)).toHaveLength(
        1,
      ),
    );
    expect(
      server.callsTo(`POST ${P}/api/tenants/${TENANT_ID}/subscriptions/renew`)[0]?.body,
    ).toEqual({ targetPlanVersionId: versionId });
  });
});

describe('Assigned association activation progress', () => {
  it.each([
    ['PENDING', false, null, 'Chờ chọn gói'],
    ['PENDING', true, 'PENDING_PAYMENT', 'Chờ thanh toán'],
    ['PROVISIONING', true, 'PENDING_PAYMENT', 'Đang khởi tạo'],
    ['ACTIVE', true, 'ACTIVE', 'Đang hoạt động'],
    ['CLOSING', true, 'ACTIVE', 'Đang đóng'],
    ['CLOSED', true, 'ACTIVE', 'Đã đóng'],
  ] as const)(
    'shows %s from real tenant progress instead of ESTABLISHED',
    async (tenantStatus, selected, initialSubscriptionStatus, label) => {
      const item = registration({
        status: 'ESTABLISHED',
        approvedTenantId: TENANT_ID,
        activation: { tenantId: TENANT_ID, tenantStatus, initialSubscriptionStatus },
      });
      if (!selected) item.requestedPlanVersion = null;
      start('/association-registration', {
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
          status: 200,
          body: item,
        }),
        [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [] }),
        [`GET ${P}/api/association-registrations/mine/page`]: () => ({
          status: 200,
          body: { items: [item], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
        }),
      });
      expect(await screen.findByText(label)).toBeInTheDocument();
      expect(screen.queryByText('Đã duyệt')).not.toBeInTheDocument();
    },
  );

  it('refreshes the detail from waiting payment to ACTIVE without granting IAM access locally', async () => {
    let active = false;
    const { user, server } = start(`/association-registration/${REGISTRATION_ID}`, {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration({
          status: 'ESTABLISHED',
          approvedTenantId: TENANT_ID,
          activation: {
            tenantId: TENANT_ID,
            tenantStatus: active ? 'ACTIVE' : 'PENDING',
            initialSubscriptionStatus: active ? 'ACTIVE' : 'PENDING_PAYMENT',
          },
        }),
      }),
      [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [] }),
    });
    expect(await screen.findByText('Chờ thanh toán')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hóa đơn và thanh toán kỳ đầu' })).toBeInTheDocument();
    active = true;
    await user.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Hóa đơn và thanh toán kỳ đầu' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kiểm tra quyền truy cập' })).toBeInTheDocument();
    expect(server.callsTo('GET /iam/api/accounts/me/permissions')).toHaveLength(0);
  });

  it('does not infer activation from an ESTABLISHED record when operational state is missing', async () => {
    start('/association-registration', {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration({ status: 'ESTABLISHED' }),
      }),
      [`GET ${P}/api/association-registrations/mine/page`]: () => ({
        status: 200,
        body: {
          items: [registration({ status: 'ESTABLISHED' })],
          page: 1,
          pageSize: 10,
          totalCount: 1,
          totalPages: 1,
        },
      }),
    });
    expect(await screen.findByText('Chưa có trạng thái kích hoạt')).toBeInTheDocument();
    expect(screen.queryByText('Đã duyệt')).not.toBeInTheDocument();
  });
});

describe('Pending association account and inline plans', () => {
  const planId = '44444444-4444-4444-8444-444444444444';
  const versionId = '33333333-3333-4333-8333-333333333333';
  const version = {
    planVersionId: versionId,
    planId,
    versionNo: 1,
    priceAmount: 500000,
    billingPeriod: 'MONTHLY',
    effectiveFrom: '2020-01-01T00:00:00Z',
    effectiveTo: null,
    createdAt: '2020-01-01T00:00:00Z',
    features: [{ featureId: 'event', code: 'EVENT_ACCESS', name: 'Sự kiện', status: 'ACTIVE' }],
    aiModels: [{ providerCode: 'LOCAL', modelCode: 'association-chat' }],
    quotas: [
      {
        quotaId: 'events',
        code: 'EVENTS_PER_MONTH',
        name: 'Sự kiện mỗi tháng',
        unit: 'sự kiện',
        limitValue: 10,
      },
    ],
  };
  const plan = {
    planId,
    code: 'STANDARD',
    name: 'Tiêu chuẩn',
    description: 'Dành cho hiệp hội',
    status: 'ACTIVE',
    versions: [version],
  };
  function assigned(selected = false) {
    return registration({
      status: 'ESTABLISHED',
      approvedTenantId: TENANT_ID,
      contactPhone: '0901234567',
      addressText: 'Hà Nội',
      requestedPlanVersion: selected ? registration().requestedPlanVersion : null,
      activation: {
        tenantId: TENANT_ID,
        tenantStatus: 'PENDING',
        initialSubscriptionStatus: selected ? 'PENDING_PAYMENT' : null,
      },
    });
  }
  const onboarding: AccessContext = { status: 'onboarding', role: 'ASSOCIATION_ADMIN' };

  it('opens the sole association with account controls, real plan benefits and direct selection; a failed selection can be retried', async () => {
    let attempts = 0;
    let selected = false;
    const { user, server, router } = start(
      '/association-registration',
      {
        [`GET ${P}/api/association-registrations/mine/page`]: () => ({
          status: 200,
          body: { items: [assigned()], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
        }),
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
          status: 200,
          body: assigned(selected),
        }),
        [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [plan] }),
        [`GET ${P}/api/platform/plans/${planId}`]: () => ({
          status: 200,
          body: { ...plan, createdAt: version.createdAt },
        }),
        [`POST ${P}/api/association-registrations/${REGISTRATION_ID}/select-plan`]: () => {
          attempts += 1;
          if (attempts === 1) return platformProblem(409);
          selected = true;
          return { status: 200, body: { subscriptionId: 'initial-subscription' } };
        },
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
          () => ({ status: 200, body: initialInvoice() }),
      },
      onboarding,
    );
    const choose = await screen.findByRole('button', { name: 'Chọn gói Tiêu chuẩn 1' });
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Tài khoản' })).getByRole('link', {
        name: /Nguyễn Văn An/,
      }),
    ).toHaveAttribute('href', '/account');
    expect(screen.getByRole('region', { name: 'Thông tin hiệp hội' })).toHaveTextContent(
      'lienhe@example.com',
    );
    expect(screen.getByRole('region', { name: 'Thông tin hiệp hội' })).toHaveTextContent(
      'owner@example.com',
    );
    expect(screen.getByRole('region', { name: 'Thông tin hiệp hội' })).toHaveTextContent('Hà Nội');
    expect(screen.getByText('Sự kiện')).toBeInTheDocument();
    expect(screen.getByText('Sự kiện mỗi tháng: 10 sự kiện')).toBeInTheDocument();
    const detailsButton = screen.getByRole('button', { name: 'Xem chi tiết gói' });
    await user.click(detailsButton);
    const dialog = await screen.findByRole('dialog', { name: 'Chi tiết gói Tiêu chuẩn' });
    expect(await within(dialog).findByText('association-chat')).toBeInTheDocument();
    expect(within(dialog).getByText('Sự kiện mỗi tháng: 10 sự kiện')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/association-registration');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(detailsButton).toHaveFocus();
    expect(screen.getByText('association-chat')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(
      server.callsTo(`POST ${P}/api/association-registrations/${REGISTRATION_ID}/select-plan`),
    ).toHaveLength(0);
    await user.click(choose);
    await waitFor(() => expect(attempts).toBe(1));
    await waitFor(() => expect(choose).not.toBeDisabled());
    expect(router.state.location.pathname).toBe('/association-registration');
    await user.click(choose);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/association-registration/${REGISTRATION_ID}/payment`,
      ),
    );
    expect(
      server
        .callsTo(`POST ${P}/api/association-registrations/${REGISTRATION_ID}/select-plan`)
        .map((request) => request.body),
    ).toEqual([{ planVersionId: versionId }, { planVersionId: versionId }]);
    expect(server.callsTo(`POST ${P}/api/tenants/${TENANT_ID}/activate`)).toHaveLength(0);
  });

  it('lets a pending administrator sign out without buying a plan', async () => {
    const { user, server, router } = start(
      '/association-registration',
      {
        [`GET ${P}/api/association-registrations/mine/page`]: () => ({
          status: 200,
          body: { items: [assigned()], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
        }),
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
          status: 200,
          body: assigned(),
        }),
        [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [] }),
      },
      onboarding,
    );
    await screen.findByText('Chưa có gói đang mở đăng ký');
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(server.callsTo('POST /iam/api/auth/logout')).toHaveLength(1);
    expect(
      server.callsTo(`POST ${P}/api/association-registrations/${REGISTRATION_ID}/select-plan`),
    ).toHaveLength(0);
  });

  it('does not offer an expired version returned by plan details', async () => {
    start(
      `/association-registration/${REGISTRATION_ID}`,
      {
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
          status: 200,
          body: assigned(),
        }),
        [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [plan] }),
        [`GET ${P}/api/platform/plans/${planId}`]: () => ({
          status: 200,
          body: { ...plan, versions: [{ ...version, effectiveTo: '2020-02-01T00:00:00Z' }] },
        }),
      },
      onboarding,
    );
    expect(await screen.findByText('Gói chưa có phiên bản đang mở đăng ký.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chọn gói Tiêu chuẩn 1' })).not.toBeInTheDocument();
  });
});

describe('Package detail account controls', () => {
  it('shows the complete package and logout on its existing detail route', async () => {
    const plan = registration().requestedPlanVersion;
    if (!plan) throw new Error('Plan fixture is required');
    const { user, server, router } = start(
      `/platform-plans/${plan.planId}`,
      {
        [`GET ${P}/api/platform/plans/${plan.planId}`]: () => ({
          status: 200,
          body: {
            planId: plan.planId,
            code: plan.planCode,
            name: plan.planName,
            description: 'Gói cho hiệp hội',
            status: 'ACTIVE',
            createdAt: plan.effectiveFrom,
            versions: [
              {
                ...plan,
                createdAt: plan.effectiveFrom,
                features: [
                  {
                    featureId: 'survey',
                    code: 'SURVEY_ACCESS',
                    name: 'Khảo sát hội viên',
                    status: 'ACTIVE',
                  },
                ],
                quotas: [
                  {
                    quotaId: 'members',
                    code: 'ACTIVE_MEMBERS',
                    name: 'Hội viên ACTIVE',
                    unit: 'hội viên',
                    limitValue: 100,
                  },
                ],
                aiModels: [{ providerCode: 'LOCAL', modelCode: 'tenant-chat' }],
              },
            ],
          },
        }),
      },
      { status: 'onboarding', role: 'ASSOCIATION_ADMIN' },
    );
    expect(await screen.findByText('Khảo sát hội viên')).toBeInTheDocument();
    expect(screen.getByText('Hội viên ACTIVE: 100 hội viên')).toBeInTheDocument();
    expect(screen.getByText('tenant-chat')).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Tài khoản' })).getByRole('link', {
        name: /Nguyễn Văn An/,
      }),
    ).toHaveAttribute('href', '/account');
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(server.callsTo('POST /iam/api/auth/logout')).toHaveLength(1);
  });
});

describe('Consistent pending administrator sidebar', () => {
  it('keeps the same association sidebar when navigating to personal settings and back', async () => {
    const item = registration({
      status: 'ESTABLISHED',
      approvedTenantId: TENANT_ID,
      requestedPlanVersion: null,
      activation: { tenantId: TENANT_ID, tenantStatus: 'PENDING', initialSubscriptionStatus: null },
    });
    const { user, router } = start(
      '/association-registration',
      {
        [`GET ${P}/api/association-registrations/mine/page`]: () => ({
          status: 200,
          body: { items: [item], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
        }),
        [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
          status: 200,
          body: item,
        }),
        [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [] }),
      },
      { status: 'onboarding', role: 'ASSOCIATION_ADMIN' },
    );
    await screen.findByText('Chưa có gói đang mở đăng ký');
    expect(
      screen.getByRole('complementary', { name: 'Thanh bên Quản trị hiệp hội' }),
    ).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('navigation', { name: 'Tài khoản' })).getByRole('link', {
        name: /Nguyễn Văn An/,
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'));
    expect(
      screen.getByRole('complementary', { name: 'Thanh bên Quản trị hiệp hội' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Hiệp hội' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/association-registration'));
    expect(await screen.findByText('Chưa có gói đang mở đăng ký')).toBeInTheDocument();
  });
});

describe('temporary association suspension', () => {
  it.each(['ACTIVE', 'SUSPENDED'] as const)(
    'requires a reason and current version for %s',
    async (initial) => {
      let status = initial;
      const action = initial === 'ACTIVE' ? 'suspend' : 'restore';
      const label = initial === 'ACTIVE' ? 'Tạm đình chỉ hiệp hội' : 'Khôi phục hoạt động';
      const { user, server } = start(
        `/admin/tenants/${TENANT_ID}`,
        {
          [`GET ${P}/api/admin/tenants/${TENANT_ID}`]: () => ({
            status: 200,
            body: tenantDetail({ status }),
          }),
          [`GET ${P}/api/admin/tenants/${TENANT_ID}/subscriptions`]: () => ({
            status: 200,
            body: { items: [], page: 1, totalPages: 0 },
          }),
          ['GET /billing-payment/api/billing/invoices']: () => ({
            status: 200,
            body: { items: [], pageNumber: 1, total: 0 },
          }),
          [`POST ${P}/api/admin/tenants/${TENANT_ID}/${action}`]: () => {
            status = initial === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
            return { status: 200, body: { tenantId: TENANT_ID, status } };
          },
        },
        SUPER_ADMIN,
      );
      await user.click(await screen.findByRole('button', { name: label }));
      const dialog = await screen.findByRole('dialog');
      const confirm = within(dialog).getByRole('button', { name: label });
      expect(confirm).toBeDisabled();
      await user.type(within(dialog).getByRole('textbox'), 'Đã kiểm tra và ghi nhận lý do');
      await user.click(confirm);
      await waitFor(() =>
        expect(server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/${action}`)).toHaveLength(
          1,
        ),
      );
      expect(server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/${action}`)[0]?.body).toEqual(
        {
          version: tenantDetail().version,
          reason: 'Đã kiểm tra và ghi nhận lý do',
        },
      );
      expect(server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/start-closing`)).toHaveLength(
        0,
      );
    },
  );
});

it.each([true, false])(
  'initial cancellation uses confirmation and the viewed term without asking for a reason (success=%s)',
  async (success) => {
    const detail = initialInvoice();
    const path = `${P}/api/association-registrations/${REGISTRATION_ID}`;
    const { user, server, router } = start(`/association-registration/${REGISTRATION_ID}/payment`, {
      [`GET ${path}`]: () => ({
        status: 200,
        body: registration({ status: 'ESTABLISHED', approvedTenantId: TENANT_ID }),
      }),
      [`GET ${path}/initial-billing/invoice`]: () => ({ status: 200, body: detail }),
      [`POST ${path}/initial-billing/cancel`]: () =>
        success ? { status: 204 } : platformProblem(503),
      [`GET ${P}/api/platform/plans`]: () => ({ status: 200, body: [] }),
    });
    await user.click(await screen.findByRole('button', { name: 'Hủy kỳ chưa thanh toán' }));
    const dialog = screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Hủy kỳ này' });
    expect(confirm).toBeEnabled();
    expect(within(dialog).queryByLabelText('Lý do hủy kỳ đầu')).not.toBeInTheDocument();
    await user.click(confirm);
    await waitFor(() =>
      expect(server.callsTo(`POST ${path}/initial-billing/cancel`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${path}/initial-billing/cancel`)[0]?.body).toEqual({
      subscriptionId: detail.invoice.sourceId,
    });
    if (success)
      await waitFor(() =>
        expect(router.state.location.pathname).toBe(`/association-registration/${REGISTRATION_ID}`),
      );
    else expect(await screen.findByRole('dialog')).toBeInTheDocument();
  },
);
