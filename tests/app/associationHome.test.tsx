import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';

vi.mock('@/app/config/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/app/config/env')>();
  return { ...original, appConfig: { ...original.appConfig, tenantBaseDomains: ['localhost'] } };
});

const tenantId = '22222222-2222-4222-8222-222222222222';

function setup(role: 'ASSOCIATION_ADMIN' | 'CUSTOM', subdomain: string | null = 'hoabinh') {
  const server = installIamServer({
    ...signedInHandlers(),
    [`GET /platform-tenant/api/associations/${tenantId}/colors`]: () => ({
      status: 200,
      body: { tenantId, primaryColor: null, secondaryColor: null, subdomain },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  const app = renderApp('/association', {
    storage,
    accessContext:
      role === 'CUSTOM'
        ? {
            status: 'resolved',
            role,
            scopeType: 'TENANT',
            scopeId: tenantId,
            permissions: ['COMMUNITY_EVENT_READ'],
          }
        : { status: 'resolved', role, scopeType: 'TENANT', scopeId: tenantId },
  });
  return { server, ...app };
}

describe('association home navigation', () => {
  it.each(['ASSOCIATION_ADMIN', 'CUSTOM'] as const)(
    'sends %s to its assigned portal from both desktop and mobile menus',
    async (role) => {
      const app = setup(role);
      await waitFor(() =>
        expect(screen.getByRole('link', { name: 'Về Trang chủ' })).toHaveAttribute(
          'href',
          'http://hoabinh.localhost:3000/',
        ),
      );
      await app.user.click(screen.getByRole('button', { name: 'Mở menu' }));
      expect(screen.getAllByRole('link', { name: 'Về Trang chủ' })).toHaveLength(2);
      for (const link of screen.getAllByRole('link', { name: 'Về Trang chủ' })) {
        expect(link).toHaveAttribute('href', 'http://hoabinh.localhost:3000/');
      }
      expect(
        app.server.callsTo(`GET /platform-tenant/api/tenants/${tenantId}/profile`),
      ).toHaveLength(0);
    },
  );

  it('keeps the general home when no portal has been assigned', async () => {
    const app = setup('ASSOCIATION_ADMIN', null);
    await screen.findByRole('heading', { name: 'Không gian hiệp hội' });
    expect(screen.getByRole('link', { name: 'Về Trang chủ' })).toHaveAttribute('href', '/');
    expect(
      app.server.callsTo(`GET /platform-tenant/api/associations/${tenantId}/colors`),
    ).toHaveLength(1);
  });
});
