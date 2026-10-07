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
  it('submits a draft only after confirmation and shows the returned status', async () => {
    const { user, server } = start(`/association-registration/${REGISTRATION_ID}`, {
      [`GET ${P}/api/association-registrations/${REGISTRATION_ID}`]: () => ({
        status: 200,
        body: registration(),
      }),
      [`POST ${P}/api/association-registrations/${REGISTRATION_ID}/submit`]: () => ({
        status: 200,
        body: registration({ status: 'SUBMITTED', submittedAt: '2026-10-03T08:00:00Z' }),
      }),
    });

    await user.click(await screen.findByRole('button', { name: 'Gửi xét duyệt' }));
    const dialog = await screen.findByRole('dialog', { name: 'Gửi hồ sơ xét duyệt?' });
    await user.click(within(dialog).getByRole('button', { name: 'Gửi xét duyệt' }));

    expect(await screen.findByText('Đã gửi hồ sơ xét duyệt.')).toBeInTheDocument();
    expect(
      server.callsTo(`POST ${P}/api/association-registrations/${REGISTRATION_ID}/submit`),
    ).toHaveLength(1);
    // Draft-only actions disappear once the registration is SUBMITTED.
    expect(screen.queryByRole('link', { name: 'Chỉnh sửa' })).not.toBeInTheDocument();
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
                currency: 'VND',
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
  it('reloads the registration after a 409 approval and does not repeat the request', async () => {
    let reads = 0;
    const { user, server } = start(
      `/admin/association-registrations/${REGISTRATION_ID}`,
      {
        [`GET ${P}/api/admin/association-registrations/${REGISTRATION_ID}`]: () => {
          reads += 1;
          return {
            status: 200,
            body: registration({
              status: reads === 1 ? 'UNDER_REVIEW' : 'REJECTED',
              rejectionReason: 'Đã xử lý ở phiên khác',
            }),
          };
        },
        [`POST ${P}/api/admin/association-registrations/${REGISTRATION_ID}/approve`]: () =>
          platformProblem(409),
      },
      SUPER_ADMIN,
    );

    await user.click(await screen.findByRole('button', { name: 'Phê duyệt' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Phê duyệt' }));

    expect(await screen.findByText(/Dữ liệu mới nhất đã được tải lại/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText('Bị từ chối').length).toBeGreaterThan(0));
    expect(
      server.callsTo(`POST ${P}/api/admin/association-registrations/${REGISTRATION_ID}/approve`),
    ).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Phê duyệt' })).not.toBeInTheDocument();
  });

  it('offers only the lifecycle actions valid for the tenant status and requires a reason', async () => {
    const { user, server } = start(
      `/admin/tenants/${TENANT_ID}`,
      {
        [`GET ${P}/api/admin/tenants/${TENANT_ID}`]: () => ({
          status: 200,
          body: tenantDetail({ status: 'ACTIVE' }),
        }),
        [`GET ${P}/api/admin/tenants/${TENANT_ID}/subscriptions`]: () => ({
          status: 200,
          body: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 },
        }),
        [`GET ${P}/api/admin/tenants/${TENANT_ID}/feature-overrides`]: () => ({
          status: 200,
          body: [],
        }),
        [`GET ${P}/api/admin/tenants/${TENANT_ID}/quota-overrides`]: () => ({
          status: 200,
          body: [],
        }),
        [`GET ${P}/api/admin/platform/features`]: () => ({ status: 200, body: [] }),
        [`GET ${P}/api/admin/platform/quotas`]: () => ({ status: 200, body: [] }),
        [`GET /billing-payment/api/billing/invoices`]: () => ({
          status: 200,
          body: { items: [], pageNumber: 1, pageSize: 50, total: 0 },
        }),
      },
      SUPER_ADMIN,
    );

    expect(await screen.findByRole('button', { name: 'Tạm đình chỉ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bắt đầu đóng' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kích hoạt lại' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đóng hiệp hội' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tạm đình chỉ' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Tạm đình chỉ' }));
    expect(await within(dialog).findByText('Vui lòng nhập lý do.')).toBeInTheDocument();
    expect(server.callsTo(`POST ${P}/api/admin/tenants/${TENANT_ID}/suspend`)).toHaveLength(0);
  });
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
