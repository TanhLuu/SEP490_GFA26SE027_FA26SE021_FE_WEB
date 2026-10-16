import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AccessContext } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
const base = '/billing-payment/api/billing';
const tenant = '22222222-2222-4222-8222-222222222222';
const unsupported = '33333333-3333-4333-8333-333333333333';
const payos = '44444444-4444-4444-8444-444444444444';
const configuration = '55555555-5555-4555-8555-555555555555';
const previousConfiguration = '66666666-6666-4666-8666-666666666666';
const access: AccessContext = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
};
interface Receiving {
  tenantPaymentConfigurationId: string;
  merchantId: string;
  status: 'ACTIVE' | 'INACTIVE';
  isDefault: boolean;
}
function setup(configured = false, active = false, olderReceiving = false) {
  const state = {
    configured,
    current: {
      tenantPaymentConfigurationId: configuration,
      merchantId: 'association-client',
      status: active ? 'ACTIVE' : 'INACTIVE',
      isDefault: active,
    } as Receiving,
    receiving: active
      ? ({
          tenantPaymentConfigurationId: configuration,
          merchantId: 'association-client',
          status: 'ACTIVE',
          isDefault: true,
        } as Receiving)
      : olderReceiving
        ? ({
            tenantPaymentConfigurationId: previousConfiguration,
            merchantId: 'previous-client',
            status: 'ACTIVE',
            isDefault: true,
          } as Receiving)
        : null,
  };
  const merchant = () => ({
    merchantId: state.configured ? 'association-client' : null,
    credentialConfigured: state.configured,
    version: state.configured ? configuration : null,
    tenantPaymentConfigurationId: state.configured ? configuration : null,
    tenantConfiguration: state.configured ? state.current : null,
    receivingConfiguration: state.receiving,
  });
  const server = installIamServer({
    ...signedInHandlers({ roles: [] }),
    [`GET ${base}/payment-channels/available`]: () => ({
      status: 200,
      body: [
        {
          paymentChannelId: unsupported,
          displayName: 'Unsupported gateway',
          providerCode: 'UNSUPPORTED',
          status: 'ACTIVE',
        },
        {
          paymentChannelId: payos,
          displayName: 'PayOS (VietQR)',
          providerCode: 'PAYOS',
          status: 'INACTIVE',
        },
      ],
    }),
    // Historical seed must never be fetched into the current-account screen.
    [`GET ${base}/tenant-payment-configurations`]: () => ({
      status: 200,
      body: {
        items: [{ destinationReference: 'DEMO-NOT-A-REAL-MERCHANT', status: 'INACTIVE' }],
        total: 1,
      },
    }),
    [`GET ${base}/payment-channels/${payos}/merchant`]: () => ({ status: 200, body: merchant() }),
    [`PUT ${base}/payment-channels/${payos}/merchant`]: () => {
      state.configured = true;
      return { status: 200, body: merchant() };
    },
    [`POST ${base}/tenant-payment-configurations/${configuration}/activate`]: () => {
      state.current.status = 'ACTIVE';
      return { status: 200, body: state.current };
    },
    [`POST ${base}/tenant-payment-configurations/${configuration}/default`]: () => {
      state.current.isDefault = true;
      state.receiving = { ...state.current };
      return { status: 200, body: state.current };
    },
    [`POST ${base}/tenant-payment-configurations/${configuration}/deactivate`]: () => {
      state.current.status = 'INACTIVE';
      state.current.isDefault = false;
      state.receiving = null;
      return { status: 200, body: state.current };
    },
    [`POST ${base}/tenant-payment-configurations/${previousConfiguration}/deactivate`]: () => {
      state.receiving = null;
      return { status: 200 };
    },
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    server,
    state,
    ...renderApp('/association/billing/receiving', { storage, accessContext: access }),
  };
}
async function confirm(app: ReturnType<typeof setup>, name: string, confirmation = name) {
  await app.user.click(await screen.findByRole('button', { name }));
  const dialog = await screen.findByRole('dialog');
  await app.user.click(within(dialog).getByRole('button', { name: confirmation }));
}
describe('association PayOS receiving account', () => {
  it('shows one card and one reload without fetching demo history or unsupported channels', async () => {
    const app = setup();
    expect(await screen.findByRole('heading', { name: 'PayOS (VietQR)' })).toBeVisible();
    expect(await screen.findByText('Chưa thiết lập')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Tải lại' })).toHaveLength(1);
    expect(screen.queryByText(/DEMO-NOT-A-REAL-MERCHANT|INACTIVE|false/)).not.toBeInTheDocument();
    expect(screen.queryByText('Unsupported gateway')).not.toBeInTheDocument();
    expect(app.server.callsTo(`GET ${base}/tenant-payment-configurations`)).toHaveLength(0);
    expect(app.server.callsTo(`GET ${base}/payment-channels/${unsupported}/merchant`)).toHaveLength(
      0,
    );
    expect(screen.queryByRole('button', { name: 'Bật nhận thanh toán' })).not.toBeInTheDocument();
  });
  it('opens the setup dialog, saves only to this tenant and leaves receiving off', async () => {
    const app = setup();
    await app.user.click(await screen.findByRole('button', { name: 'Thiết lập tài khoản' }));
    const dialog = within(await screen.findByRole('dialog'));
    await app.user.type(dialog.getByLabelText(/Client ID/), 'association-client');
    await app.user.type(dialog.getByLabelText(/^API Key/), 'fixture-api');
    await app.user.type(dialog.getByLabelText(/^Checksum Key/), 'fixture-checksum');
    await app.user.click(dialog.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
    await waitFor(() =>
      expect(app.server.callsTo(`PUT ${base}/payment-channels/${payos}/merchant`)).toHaveLength(1),
    );
    expect(app.server.callsTo(`PUT ${base}/payment-channels/${payos}/merchant`)[0]?.body).toEqual({
      merchantId: 'association-client',
      apiKey: 'fixture-api',
      checksumKey: 'fixture-checksum',
      expectedVersion: null,
    });
    expect(await screen.findByRole('button', { name: 'Bật nhận thanh toán' })).toBeVisible();
    expect(
      app.server.callsTo(`POST ${base}/tenant-payment-configurations/${configuration}/activate`),
    ).toHaveLength(0);
    expect(
      app.server.requests.some((request) => request.path.startsWith('/billing-payment/api/admin/')),
    ).toBe(false);
  });
  it('activates then selects the saved account after one confirmation, and can stop receiving', async () => {
    const app = setup(true);
    await confirm(app, 'Bật nhận thanh toán');
    expect(await screen.findByText('Đã bật nhận thanh toán vào tài khoản đã chọn.')).toBeVisible();
    const changes = app.server.requests.filter(
      (request) =>
        request.method === 'POST' && request.path.includes('tenant-payment-configurations'),
    );
    expect(changes.map((request) => request.path)).toEqual([
      `${base}/tenant-payment-configurations/${configuration}/activate`,
      `${base}/tenant-payment-configurations/${configuration}/default`,
    ]);
    const postUrls = vi
      .mocked(fetch)
      .mock.calls.map(([url, options]) => ({
        url: new URL(String(url), 'http://localhost'),
        method: options?.method,
      }))
      .filter(
        (call) =>
          call.method === 'POST' && call.url.pathname.includes('tenant-payment-configurations'),
      );
    for (const call of postUrls) {
      expect(call.url.searchParams.get('tenantId')).toBe(tenant);
      expect(call.url.searchParams.get('iamScopeId')).toBe(tenant);
    }
    await confirm(app, 'Ngừng nhận thanh toán');
    expect(await screen.findByText('Đã ngừng nhận thanh toán mới.')).toBeVisible();
    expect(await screen.findByText('Chưa bật nhận thanh toán')).toBeVisible();
  });
  it('shows the previous receiving account and switches only after explicit confirmation', async () => {
    const app = setup(true, false, true);
    expect(await screen.findByText(/Đang nhận tiền vào Client ID previous-client/)).toBeVisible();
    expect(screen.queryByRole('heading', { name: /previous-client/ })).not.toBeInTheDocument();
    await confirm(app, 'Chuyển sang tài khoản này', 'Bật nhận thanh toán');
    await waitFor(() => expect(screen.queryByText(/previous-client/)).not.toBeInTheDocument());
    expect(
      app.server.callsTo(
        `POST ${base}/tenant-payment-configurations/${previousConfiguration}/deactivate`,
      ),
    ).toHaveLength(0);
  });
  it('can stop the previous receiver even before choosing a replacement', async () => {
    const app = setup(true, false, true);
    await confirm(app, 'Ngừng nhận thanh toán');
    expect(await screen.findByText('Đã ngừng nhận thanh toán mới.')).toBeVisible();
    expect(
      app.server.callsTo(
        `POST ${base}/tenant-payment-configurations/${previousConfiguration}/deactivate`,
      ),
    ).toHaveLength(1);
    expect(
      app.server.callsTo(`POST ${base}/tenant-payment-configurations/${configuration}/deactivate`),
    ).toHaveLength(0);
  });
  it('does not claim receiving succeeded when default selection fails, and retries without reactivation', async () => {
    const app = setup(true);
    let failed = true;
    app.server.on(`POST ${base}/tenant-payment-configurations/${configuration}/default`, () => {
      if (failed) return { status: 422, body: { code: 'PAYOS_CALLBACK_CONFIGURATION_INVALID' } };
      app.state.current.isDefault = true;
      app.state.receiving = { ...app.state.current };
      return { status: 200, body: app.state.current };
    });
    await confirm(app, 'Bật nhận thanh toán');
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByText(/Máy chủ chưa có URL quay lại hợp lệ/)).toBeVisible();
    expect(
      screen.queryByText('Đã bật nhận thanh toán vào tài khoản đã chọn.'),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Bật nhận thanh toán' })).toBeEnabled(),
    );
    failed = false;
    await app.user.click(dialog.getByRole('button', { name: 'Bật nhận thanh toán' }));
    expect(await screen.findByText('Đã bật nhận thanh toán vào tài khoản đã chọn.')).toBeVisible();
    expect(
      app.server.callsTo(`POST ${base}/tenant-payment-configurations/${configuration}/activate`),
    ).toHaveLength(1);
  });
});
