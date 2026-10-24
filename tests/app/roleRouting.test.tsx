import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AccessContext } from '@/core/auth';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';

// Access contexts are injected as already-authoritative state; IAM itself is mocked only for the
// session/profile calls the app makes today.
const TEST_SCOPE_ID = '9a8b7c6d-0000-4000-8000-000000000003';

function signedIn(path: string, accessContext?: AccessContext) {
  installIamServer(
    signedInHandlers({
      roles:
        accessContext?.status === 'resolved' && accessContext.role === 'SUPER_ADMIN'
          ? ['SUPER_ADMIN']
          : [],
    }),
  );
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext });
}

describe('Role-based application routing', () => {
  it.each([
    ['SUPER_ADMIN', 'PLATFORM', null, '/admin', 'Tổng quan nền tảng'],
    ['ASSOCIATION_ADMIN', 'TENANT', TEST_SCOPE_ID, '/association', 'Không gian hiệp hội'],
    ['BUSINESS_OWNER', 'COMPANY', TEST_SCOPE_ID, '/business', 'Trang chủ doanh nghiệp'],
  ] as const)(
    'routes a resolved %s context to its area',
    async (role, scopeType, scopeId, path, title) => {
      const { router } = signedIn('/app', { status: 'resolved', role, scopeType, scopeId });

      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(path);
      if (role !== 'SUPER_ADMIN') {
        expect(screen.queryByRole('button', { name: 'Thu gọn thanh bên' })).not.toBeInTheDocument();
        expect(document.querySelector('.sa-theme')).toBeNull();
      }
    },
  );

  it('falls back to /account without denying access when the context is unresolved', async () => {
    const { router } = signedIn('/business', { status: 'unresolved' });

    expect(await screen.findByText('Chưa xác định được quyền truy cập')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/account');
    expect(screen.queryByText('Bạn không có quyền truy cập trang này.')).not.toBeInTheDocument();
  });

  it('shows the forbidden state when a resolved account opens another role area', async () => {
    const { router, user } = signedIn('/admin', {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: TEST_SCOPE_ID,
    });

    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quay lại' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/business'));
  });
});
