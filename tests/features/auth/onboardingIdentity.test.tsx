import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { accessContextWithOnboarding } from '@/core/auth/accessContext';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { accountProfile, tokenPair } from '@tests/mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

function handlers(onboardingRole: 'ASSOCIATION_ADMIN' | 'BUSINESS_OWNER') {
  return {
    ...signedInHandlers(),
    'GET /iam/api/accounts/me': () => ({ status: 200, body: accountProfile({ onboardingRole }) }),
    'POST /iam/api/auth/login': () => ({ status: 200, body: tokenPair() }),
    'GET /platform-tenant/api/association-registrations/mine/page': () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 1 },
    }),
    'GET /company-membership/api/business-registrations/mine': () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 10, total: 0 },
    }),
  };
}

const cases = [
  ['ASSOCIATION_ADMIN', '/association-registration', 'Hiệp hội được cấp'],
  ['BUSINESS_OWNER', '/business-registration', 'Đăng ký doanh nghiệp'],
] as const;

describe('Account onboarding identity', () => {
  it.each(cases)('login routes %s to its own onboarding', async (role, path, heading) => {
    installIamServer(handlers(role));
    const { user, router, session } = renderApp('/login');
    await user.type(await screen.findByLabelText(/^Email/), 'person@example.test');
    await user.type(screen.getByLabelText(/^Mật khẩu/), 'ExamplePass42!');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
    expect(await screen.findByRole('heading', { name: heading, level: 1 })).toBeInTheDocument();
    expect(session.getSnapshot().accessContext).toEqual({ status: 'onboarding', role });
  });

  it.each(cases)('restores %s without opening an operational workspace', async (role, path) => {
    installIamServer(handlers(role));
    const storage = createMemoryStore();
    persistedSession(storage);
    const { router } = renderApp(role === 'ASSOCIATION_ADMIN' ? '/association' : '/business', {
      storage,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
  });

  it.each(cases)('account page shows only the %s onboarding action', async (role) => {
    installIamServer(handlers(role));
    const storage = createMemoryStore();
    persistedSession(storage);
    renderApp('/account', { storage });
    const own =
      role === 'ASSOCIATION_ADMIN' ? 'Chọn gói cho hiệp hội' : 'Hoàn thiện hồ sơ doanh nghiệp';
    const other =
      role === 'ASSOCIATION_ADMIN' ? 'Hoàn thiện hồ sơ doanh nghiệp' : 'Chọn gói cho hiệp hội';
    expect(await screen.findByRole('link', { name: own })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: other })).not.toBeInTheDocument();
  });

  it('refresh replaces onboarding with the live Company assignment after approval', async () => {
    const server = installIamServer(handlers('BUSINESS_OWNER'));
    const storage = createMemoryStore();
    persistedSession(storage);
    const { session } = renderApp('/account', { storage });
    await waitFor(() => expect(session.getSnapshot().accessContext.status).toBe('onboarding'));
    server.on('GET /iam/api/accounts/me/company-access', () => ({
      status: 200,
      body: {
        scopeType: 'COMPANY',
        scopeId: 'aaaaaaaa-0000-4000-8000-000000000001',
        roles: [{ code: 'BUSINESS_OWNER', type: 'SYSTEM' }],
        permissions: [],
        mfaVerified: false,
      },
    }));
    const context = await session.refreshAccessContext();
    expect(context).toMatchObject({
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
    });
  });

  it('onboarding identity cannot replace a live assignment or produce a Super Admin', () => {
    const context = {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    } as const;
    expect(accessContextWithOnboarding(context, { onboardingRole: 'BUSINESS_OWNER' })).toBe(
      context,
    );
    expect(accessContextWithOnboarding({ status: 'unresolved' }, {})).toEqual({
      status: 'unresolved',
    });
  });
});
