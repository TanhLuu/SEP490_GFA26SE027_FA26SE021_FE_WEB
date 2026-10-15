import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AccessContext } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

const base = '/billing-payment/api/billing';
const tenant = '22222222-2222-4222-8222-222222222222';
const unsupported = '33333333-3333-4333-8333-333333333333';
const payos = '44444444-4444-4444-8444-444444444444';
const configuration = '55555555-5555-4555-8555-555555555555';
const access: AccessContext = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
};
function setup() {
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
    [`GET ${base}/tenant-payment-configurations`]: () => ({
      status: 200,
      body: { items: [], total: 0 },
    }),
    [`GET ${base}/payment-channels/${unsupported}/merchant`]: () => ({
      status: 200,
      body: { merchantId: null, credentialConfigured: false, version: null },
    }),
    [`GET ${base}/payment-channels/${payos}/merchant`]: () => ({
      status: 200,
      body: { merchantId: null, credentialConfigured: false, version: null },
    }),
    [`PUT ${base}/payment-channels/${payos}/merchant`]: () => ({
      status: 200,
      body: { tenantPaymentConfigurationId: configuration },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    server,
    ...renderApp('/association/billing/receiving', { storage, accessContext: access }),
  };
}
describe('Association payment channel choice', () => {
  it('ignores an extra unsupported channel returned by an older backend', async () => {
    const app = setup();
    expect(await screen.findByRole('heading', { name: 'PayOS (VietQR)' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Unsupported gateway' })).not.toBeInTheDocument();
    expect(app.server.callsTo(`GET ${base}/payment-channels/${unsupported}/merchant`)).toHaveLength(
      0,
    );
    expect(await screen.findAllByRole('button', { name: 'Thiết lập tài khoản' })).toHaveLength(1);
  });

  it('configures the association PayOS merchant independently of platform administration', async () => {
    const app = setup();
    const section = (await screen.findByRole('heading', { name: 'PayOS (VietQR)' })).closest(
      'section',
    );
    if (!section) throw new Error('PayOS section missing');
    const card = within(section);
    const add = await card.findByRole('button', { name: 'Thiết lập tài khoản' });
    await waitFor(() => expect(add).toBeEnabled());
    await app.user.click(add);
    await app.user.type(card.getByLabelText(/Client ID/), 'association-client');
    await app.user.type(card.getByLabelText(/^API Key/), 'fixture-api');
    await app.user.type(card.getByLabelText(/^Checksum Key/), 'fixture-checksum');
    await app.user.click(card.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
    await waitFor(() =>
      expect(app.server.callsTo(`PUT ${base}/payment-channels/${payos}/merchant`)).toHaveLength(1),
    );
    expect(app.server.callsTo(`PUT ${base}/payment-channels/${payos}/merchant`)[0]?.body).toEqual({
      merchantId: 'association-client',
      apiKey: 'fixture-api',
      checksumKey: 'fixture-checksum',
      expectedVersion: null,
    });
    expect(app.server.callsTo(`GET ${base}/payment-channels`)).toHaveLength(0);
    expect(
      app.server.callsTo('GET /billing-payment/api/admin/billing/payment-channels'),
    ).toHaveLength(0);
  });
  it('sets only this association configuration as the channel for new payments', async () => {
    const app = setup();
    app.server.on(`GET ${base}/tenant-payment-configurations`, () => ({
      status: 200,
      body: {
        items: [
          {
            tenantPaymentConfigurationId: configuration,
            paymentChannelId: payos,
            destinationReference: 'association-client',
            status: 'ACTIVE',
            isDefault: false,
            secretReferenceConfigured: true,
          },
        ],
        total: 1,
      },
    }));
    app.server.on(`POST ${base}/tenant-payment-configurations/${configuration}/default`, () => ({
      status: 200,
      body: { isDefault: true },
    }));
    const button = await screen.findByRole('button', { name: 'Dùng để nhận thanh toán mới' });
    await waitFor(() => expect(button).toBeEnabled());
    expect(
      screen.getByRole('heading', { name: 'PayOS (VietQR) · association-client' }),
    ).toBeVisible();
    await app.user.click(button);
    await waitFor(() =>
      expect(
        app.server.callsTo(`POST ${base}/tenant-payment-configurations/${configuration}/default`),
      ).toHaveLength(1),
    );
    expect(
      app.server.callsTo(
        'POST /billing-payment/api/admin/billing/payment-channels/' + payos + '/activate',
      ),
    ).toHaveLength(0);
  });
});
