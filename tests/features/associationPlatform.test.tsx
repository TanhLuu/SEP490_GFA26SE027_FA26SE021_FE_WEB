import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  const server = installIamServer({ ...signedInHandlers(), ...handlers });
  const storage = createMemoryStore();
  persistedSession(storage);
  const view = renderApp(path, {
    storage,
    accessContext: accessContext ?? { status: 'unresolved' },
  });
  return { ...view, server };
}

describe('Association applicant', () => {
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
        body: registration({ status: 'APPROVED', approvedTenantId: TENANT_ID }),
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
              payUrl: 'https://test-payment.momo.vn/pay/abc',
            },
          };
        },
    });

    await user.click(await screen.findByRole('button', { name: 'Thanh toán qua MoMo' }));
    expect(
      await screen.findByText(/Chưa xác định được kết quả khởi tạo thanh toán/),
    ).toBeInTheDocument();
    // The invoice is still unpaid: the page shows the pending state, not a success.
    expect(screen.getByText('Đang chờ xác nhận thanh toán')).toBeInTheDocument();
    expect(screen.queryByText('Khởi tạo hiệp hội')).not.toBeInTheDocument();

    // Exhausting the polling budget is not a terminal payment answer.
    for (let count = 0; count < 12; count += 1) {
      const poll = scheduledPolls.shift();
      if (!poll) throw new Error('Expected an invoice poll');
      await act(async () => poll());
    }
    expect(await screen.findByText(/Chưa ghi nhận kết quả/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Bắt đầu lần thanh toán mới' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://test-payment.momo.vn/pay/abc'),
    );

    const bodies = server
      .callsTo(
        `POST ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/payment-intents`,
      )
      .map((request) => request.body as { clientRequestId: string });
    expect(bodies).toHaveLength(2);
    expect(bodies[0]?.clientRequestId).toBe(bodies[1]?.clientRequestId);
    expect(Object.keys(bodies[0] ?? {})).toEqual(['clientRequestId']);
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
            body: registration({ status: 'APPROVED', approvedTenantId: TENANT_ID }),
          }),
          [`GET ${P}/api/association-registrations/${REGISTRATION_ID}/initial-billing/invoice`]:
            () => ({ status: 200, body: initialInvoice('ISSUED') }),
        });
        user = view.user;
        server = view.server;
      } else {
        server = installIamServer({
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
          <TermPayment
            tenantId={TENANT_ID}
            subscriptionId={REGISTRATION_ID}
            onSettled={() => {}}
          />,
        );
        user = userEvent.setup();
      }
      try {
        await user.click(await screen.findByRole('button', { name: 'Thanh toán qua MoMo' }));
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
      expect(
        await screen.findByRole('heading', { name: 'Hiệp hội trên nền tảng' }),
      ).toBeInTheDocument();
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
      autoRenew: false,
      billingInvoiceId: null,
      cancelAtPeriodEnd: false,
      cancellationReason: null,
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
