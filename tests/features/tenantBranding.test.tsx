import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AccessContext } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID, platformProblem } from '@tests/mocks/platformFixtures';

const P = `/platform-tenant/api/tenants/${TENANT_ID}`;
const C = `/platform-tenant/api/associations/${TENANT_ID}/colors`;
const initial = {
  logoObjectKey: 'existing-logo',
  faviconObjectKey: null,
  primaryColor: '#123456',
  secondaryColor: null,
  updatedAt: '2026-10-10T00:00:00Z',
};
function setup(context: AccessContext, handlers: Parameters<typeof installIamServer>[0]) {
  const server = installIamServer({ ...signedInHandlers(), ...handlers });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { server, ...renderApp('/association/profile', { storage, accessContext: context }) };
}
const admin: AccessContext = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: TENANT_ID,
};

describe('Branding save and scoped theme', () => {
  it('validates input, preserves a failed draft, saves existing object keys and refreshes theme only after success', async () => {
    let saved = initial;
    let failed = true;
    const app = setup(admin, {
      [`GET ${P}/branding`]: () => ({ status: 200, body: saved }),
      [`GET ${C}`]: () => ({
        status: 200,
        body: {
          tenantId: TENANT_ID,
          primaryColor: saved.primaryColor,
          secondaryColor: saved.secondaryColor,
        },
      }),
      [`PUT ${P}/branding`]: (r) => {
        if (failed) return platformProblem(503);
        saved = { ...initial, ...(r.body as object) };
        return { status: 200, body: saved };
      },
    });
    const primary = await screen.findByLabelText('Màu chủ đạo');
    await app.user.clear(primary);
    await app.user.type(primary, 'invalid');
    await app.user.click(screen.getByRole('button', { name: 'Lưu nhận diện' }));
    expect(app.server.callsTo(`PUT ${P}/branding`)).toHaveLength(0);
    await app.user.clear(primary);
    await app.user.type(primary, '#661122');
    await app.user.click(screen.getByRole('button', { name: 'Lưu nhận diện' }));
    await waitFor(() => expect(app.server.callsTo(`PUT ${P}/branding`)).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Lưu nhận diện' })).not.toBeDisabled(),
    );
    expect(primary).toHaveValue('#661122');
    const scope = () => app.container.querySelector('[data-tenant-colors]') as HTMLElement;
    expect(scope().style.getPropertyValue('--bc-color-action-primary')).toBe('#123456');
    failed = false;
    await app.user.click(screen.getByRole('button', { name: 'Lưu nhận diện' }));
    await waitFor(() =>
      expect(scope().style.getPropertyValue('--bc-color-action-primary')).toBe('#661122'),
    );
    expect(app.server.callsTo(`PUT ${P}/branding`)[1]?.body).toEqual({
      expectedUpdatedAt: '2026-10-10T00:00:00Z',
      logoObjectKey: 'existing-logo',
      faviconObjectKey: null,
      primaryColor: '#661122',
      secondaryColor: null,
    });
    expect(screen.queryByRole('link', { name: 'Xuất dữ liệu' })).not.toBeInTheDocument();
  });

  it('keeps branding read-only for staff without update permission', async () => {
    const app = setup(
      {
        status: 'resolved',
        role: 'CUSTOM',
        scopeType: 'TENANT',
        scopeId: TENANT_ID,
        permissions: ['TENANT_BRANDING_READ'],
      },
      {
        [`GET ${P}/branding`]: () => ({ status: 200, body: initial }),
        [`GET ${C}`]: () => ({
          status: 200,
          body: { tenantId: TENANT_ID, primaryColor: initial.primaryColor, secondaryColor: null },
        }),
      },
    );
    expect(await screen.findByLabelText('Màu chủ đạo')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Lưu nhận diện' })).not.toBeInTheDocument();
    expect(app.server.callsTo(`PUT ${P}/branding`)).toHaveLength(0);
  });
});
