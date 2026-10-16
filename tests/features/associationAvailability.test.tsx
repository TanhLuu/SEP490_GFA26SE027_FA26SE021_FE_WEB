import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID } from '@tests/mocks/platformFixtures';

describe('association temporary suspension workspace', () => {
  it('keeps profile readable, disables saving and points AA to support', async () => {
    const path = `/platform-tenant/api/associations/${TENANT_ID}/availability`;
    const profilePath = `/platform-tenant/api/tenants/${TENANT_ID}/profile`;
    const server = installIamServer({
      ...signedInHandlers(),
      [`GET ${path}`]: () => ({
        status: 200,
        body: { tenantId: TENANT_ID, status: 'SUSPENDED', reason: 'Đang xác minh', version: 3 },
      }),
      [`GET ${profilePath}`]: () => ({
        status: 200,
        body: {
          tenantId: TENANT_ID,
          displayName: 'Hiệp hội thử nghiệm',
          contactEmail: 'aa@example.test',
          version: 3,
        },
      }),
    });
    const storage = createMemoryStore();
    persistedSession(storage);
    renderApp('/association/profile', {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'ASSOCIATION_ADMIN',
        scopeType: 'TENANT',
        scopeId: TENANT_ID,
      },
    });
    expect(await screen.findByText(/Đang xác minh/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'gửi hỗ trợ' })).toHaveAttribute(
      'href',
      '/association/support',
    );
    await waitFor(() => expect(server.callsTo(`GET ${profilePath}`)).toHaveLength(1));
    const save = screen.queryByRole('button', { name: /Lưu/ });
    if (save) expect(save).toBeDisabled();
    expect(server.callsTo(`PUT ${profilePath}`)).toHaveLength(0);
  });
});
