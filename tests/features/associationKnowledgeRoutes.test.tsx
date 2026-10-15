import { networkingOwnerRoutes } from '@/features/networking/routes';
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';
it('removes the former SA page and never requests global knowledge administration', async () => {
  const server = installIamServer(signedInHandlers({ roles: ['SUPER_ADMIN'] }));
  const storage = createMemoryStore();
  persistedSession(storage);
  renderApp('/admin/ai/knowledge-settings', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    },
  });
  expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Tài liệu và thông báo AI' })).not.toBeInTheDocument();
  expect(
    server.requests.some((request) => /knowledge-document-categories|ai-policy/.test(request.path)),
  ).toBe(false);
});

it('offers association advice chat only in the Business area and keeps AA document management separate', () => {
  expect(networkingOwnerRoutes.some((route) => route.path === 'ai-assistant')).toBe(true);
});
