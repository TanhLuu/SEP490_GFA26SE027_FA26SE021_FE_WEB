import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

const A = '22222222-2222-4222-8222-222222222222';
const B = '33333333-3333-4333-8333-333333333333';
const root = '/platform-tenant/api/admin';
const overview = {
  generatedAt: '2035-04-01T00:00:00Z',
  totalTenants: 12,
  activeTenants: 8,
  expiringWithin30Days: 3,
  provisioningTenants: 1,
  statusCounts: [
    { status: 'ACTIVE', count: 8 },
    { status: 'PROVISIONING', count: 1 },
    { status: 'PENDING', count: 3 },
  ],
};
function usage(used: number) {
  const period = {
    periodStart: '2035-04-01T00:00:00Z',
    periodEnd: '2035-04-02T00:00:00Z',
    budget: 50000,
    usedTokens: used,
    reservedTokens: 2,
    remainingTokens: 50000 - used - 2,
    unlimited: false,
    resetAt: '2035-04-02T00:00:00Z',
  };
  return {
    tenantId: A,
    policyConfigured: true,
    daily: period,
    monthly: { ...period, budget: 500000, usedTokens: 900 },
    models: [],
    accountedTokensAllTime: 900,
  };
}
function start(extra: Parameters<typeof installIamServer>[0] = {}) {
  const server = installIamServer({
    ...signedInHandlers(),
    [`GET ${root}/platform/overview`]: () => ({ status: 200, body: overview }),
    [`GET ${root}/tenants`]: () => ({
      status: 200,
      body: {
        items: [
          { tenantId: A, legalName: 'Hiệp hội kiểm thử A', tenantCode: 'A', status: 'ACTIVE' },
          { tenantId: B, legalName: 'Hiệp hội kiểm thử B', tenantCode: 'B', status: 'ACTIVE' },
        ],
        page: 1,
        pageSize: 20,
        totalPages: 1,
        totalCount: 2,
      },
    }),
    [`GET ${root}/tenants/${A}/storage`]: () => ({
      status: 200,
      body: { tenantId: A, ready: true, services: [] },
    }),
    [`GET ${root}/tenants/${B}/storage`]: () => ({
      status: 200,
      body: { tenantId: B, ready: true, services: [] },
    }),
    [`GET ${root}/platform/ai/tenants/${A}/token-usage`]: () => ({ status: 200, body: usage(111) }),
    [`GET ${root}/platform/ai/tenants/${B}/token-usage`]: () => ({
      status: 200,
      body: { ...usage(222), tenantId: B },
    }),
    ...extra,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  renderApp('/admin', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    },
  });
  return server;
}

describe('Tổng quan vận hành SA', () => {
  it('hiện số liệu và biểu đồ từ API, cùng quota hiệp hội được chọn', async () => {
    start();
    expect(await screen.findByText('111')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByLabelText('Biểu đồ số hiệp hội theo trạng thái')).toBeInTheDocument();
    expect(screen.getByText('Hết hạn trong 30 ngày')).toBeInTheDocument();
  });
  it('đổi hiệp hội gọi đúng hai API hiện có và không giữ quota cũ', async () => {
    const server = start();
    const user = userEvent.setup();
    await screen.findByText('111');
    await user.selectOptions(screen.getByLabelText('Hiệp hội cần kiểm tra'), B);
    expect(await screen.findByText('222')).toBeInTheDocument();
    expect(screen.queryByText('111')).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${root}/tenants/${B}/storage`)).toHaveLength(1);
    expect(server.callsTo(`GET ${root}/platform/ai/tenants/${B}/token-usage`)).toHaveLength(1);
  });
  it('API tổng quan lỗi không hiện số 0 giả và không chặn quota riêng', async () => {
    start({
      [`GET ${root}/platform/overview`]: () => ({
        status: 503,
        body: { code: 'SERVICE_UNAVAILABLE', title: 'SERVICE_UNAVAILABLE', status: 503 },
      }),
    });
    expect(await screen.findByText('111')).toBeInTheDocument();
    expect(screen.queryByText('Tổng hiệp hội')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Biểu đồ số hiệp hội theo trạng thái')).not.toBeInTheDocument();
  });
});
