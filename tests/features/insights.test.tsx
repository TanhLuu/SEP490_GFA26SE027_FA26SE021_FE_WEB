import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EffectivePermissionsDto } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const tenantPath = (path: string) => `/insights-audit/api/insights/tenants/${tenant}${path}`;

const admin = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;

const row = (code: string, value: number, extra: Record<string, unknown> = {}) => ({
  code,
  unit: 'COUNT',
  semantics: 'CURRENT_STATE_AT_CAPTURE',
  dimensionType: 'NONE',
  dimensionId: null,
  dimensionLabel: null,
  value,
  start: '2026-09-01T00:00:00Z',
  end: '2026-10-01T00:00:00Z',
  capturedAt: '2026-10-01T00:00:00Z',
  ...extra,
});

const report = (
  code: string,
  current: unknown[],
  previous: unknown[] = [],
  availability = 'OBSERVED_DATA',
) => ({
  code,
  tenantId: tenant,
  period: { start: '2026-09-01T00:00:00Z', end: '2026-10-01T00:00:00Z' },
  current,
  previous,
  availability,
});

let server: ReturnType<typeof installIamServer>;

function tenantAuthority(permissions: string[]): EffectivePermissionsDto {
  return {
    scopeType: 'TENANT',
    scopeId: tenant,
    roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
    permissions,
    mfaVerified: true,
  };
}

function setup(authority: EffectivePermissionsDto) {
  server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({ status: 200, body: authority }),
  });
}

function open(path: string, context: typeof admin) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

describe('Association Insights', () => {
  beforeEach(() => setup(tenantAuthority(['INSIGHTS_REPORT_READ'])));

  it('removes the overview route and navigation without fetching its report families', async () => {
    open('/association/insights', admin);
    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tổng quan báo cáo' })).not.toBeInTheDocument();
    expect(
      server.requests.filter((request) => request.path.startsWith(tenantPath('/reports/'))),
    ).toHaveLength(0);
  });
  it('keeps the authorized individual report and its comparison without an overview backlink', async () => {
    server.on(`GET ${tenantPath('/reports/MEMBERSHIP')}`, () => ({
      status: 200,
      body: report('MEMBERSHIP', [row('MEMBERSHIP_ACTIVE', 42)], [row('MEMBERSHIP_ACTIVE', 37)]),
    }));
    open('/association/insights/reports/MEMBERSHIP', admin);
    expect(await screen.findByText('Hội viên đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('37')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tổng quan báo cáo' })).not.toBeInTheDocument();
    expect(
      screen
        .queryAllByRole('link')
        .some((link) => link.getAttribute('href') === '/association/insights'),
    ).toBe(false);
    expect(server.callsTo(`GET ${tenantPath('/reports/PAYMENT')}`)).toHaveLength(0);
  });
});
