import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { insightsApi } from '@/features/insights/api/insightsApi';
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
  it('keeps member support out of Super Admin navigation while retaining AI management', async () => {
    signedIn('/admin', {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    });
    await screen.findByRole('heading', { name: 'Tổng quan nền tảng' });
    expect(screen.queryByRole('link', { name: 'Gợi ý chăm sóc hội viên' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quản trị AI' })).toHaveAttribute(
      'href',
      '/admin/ai/providers',
    );
  });

  it.each([
    ['/admin/insights/engagement', 'Không tìm thấy trang'],
    ['/association/insights/engagement', 'Bạn không có quyền truy cập trang này.'],
  ])(
    'blocks member support at %s for Super Admin without loading member data',
    async (path, title) => {
      const load = vi.spyOn(insightsApi, 'engagement');
      const queue = vi.spyOn(insightsApi, 'queueNarrative');
      signedIn(path, {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      });
      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
      expect(load).not.toHaveBeenCalled();
      expect(queue).not.toHaveBeenCalled();
    },
  );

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
    },
  );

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
