import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

it('does not fetch the SA directory for a Business Owner', async () => {
  const server = installIamServer(signedInHandlers());
  const storage = createMemoryStore();
  persistedSession(storage);
  renderApp('/admin/companies', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: '11111111-1111-4111-8111-111111111111',
    },
  });
  expect(
    await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
  ).toBeVisible();
  expect(server.callsTo('GET /company-membership/api/admin/companies')).toHaveLength(0);
});
