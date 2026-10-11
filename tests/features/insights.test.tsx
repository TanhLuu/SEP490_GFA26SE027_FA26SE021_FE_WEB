import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EffectivePermissionsDto } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { platformPermissions, problem } from '../mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const company = '11111111-1111-4111-8111-111111111111';
const membership = '33333333-3333-4333-8333-333333333333';
const correlation = '44444444-4444-4444-8444-444444444444';
const tenantPath = (path: string) => `/insights-audit/api/insights/tenants/${tenant}${path}`;
const adminPath = (path: string) => `/insights-audit/api/admin/insights${path}`;

const admin = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;
const owner = {
  status: 'resolved',
  role: 'BUSINESS_OWNER',
  scopeType: 'COMPANY',
  scopeId: company,
} as const;
const superAdmin = {
  status: 'resolved',
  role: 'SUPER_ADMIN',
  scopeType: 'PLATFORM',
  scopeId: null,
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

function open(path: string, context: typeof admin | typeof owner | typeof superAdmin) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

const insightsCalls = () =>
  server.requests.filter((request) => request.path.startsWith('/insights-audit'));

describe('Association Insights', () => {
  beforeEach(() => setup(tenantAuthority(['INSIGHTS_REPORT_READ'])));

  it('composes the dashboard from the permitted families only and never shows NOT_AVAILABLE as zero', async () => {
    server.on(`GET ${tenantPath('/reports/MEMBERSHIP')}`, () => ({
      status: 200,
      body: report('MEMBERSHIP', [row('MEMBERSHIP_ACTIVE', 42)], [row('MEMBERSHIP_ACTIVE', 37)]),
    }));
    server.on(`GET ${tenantPath('/reports/EVENT_AND_COMMUNICATION')}`, () => ({
      status: 200,
      body: report('EVENT_AND_COMMUNICATION', [], [], 'NOT_AVAILABLE'),
    }));
    server.on(`GET ${tenantPath('/reports/TRADE_PROMOTION')}`, () =>
      problem(503, 'SOURCE_B2B_UNAVAILABLE'),
    );
    open('/association/insights', admin);
    expect(await screen.findByText('Hội viên đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('37')).toBeInTheDocument();
    expect(
      await screen.findByText(/Điều này không có nghĩa là giá trị bằng 0/),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Nguồn số liệu đang gián đoạn. Vui lòng thử lại sau.'),
    ).toBeInTheDocument();
    // Without INSIGHTS_FINANCIAL_READ the PAYMENT family is not requested at all.
    expect(server.callsTo(`GET ${tenantPath('/reports/PAYMENT')}`)).toHaveLength(0);
  });

  it('shows Backend risk levels and analyzes only a listed company, then reloads the list', async () => {
    const projection = {
      engagementRiskProjectionId: correlation,
      tenantId: tenant,
      companyId: company,
      membershipId: membership,
      score: 35,
      riskLevel: 'HIGH',
      explanationSummary: 'Ít tham gia sự kiện trong 90 ngày.',
      sourceCalculatedAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    };
    server.on(`GET ${tenantPath('/engagement')}`, () => ({
      status: 200,
      body: { items: [projection], page: 1, size: 20, total: 1 },
    }));
    server.on(`GET ${tenantPath('/reports/ENGAGEMENT')}`, () => ({
      status: 200,
      body: report('ENGAGEMENT', [], [], 'NOT_AVAILABLE'),
    }));
    server.on(`POST ${tenantPath(`/engagement/${company}/analyze`)}`, () => ({
      status: 200,
      body: { status: 'APPLIED' },
    }));
    const { user } = open('/association/insights/engagement', admin);
    expect(await screen.findByText('Điểm 35/100')).toBeInTheDocument();
    expect(screen.getByText('Rủi ro cao', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Ít tham gia sự kiện trong 90 ngày.')).toBeInTheDocument();
    expect(screen.getByText(/BACKEND GAP/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tính lại' }));
    expect(await screen.findByText('Đã cập nhật kết quả tính mới.')).toBeInTheDocument();
    expect(
      server.callsTo(`POST ${tenantPath(`/engagement/${company}/analyze`)}`)[0]?.body,
    ).toBeUndefined();
    await waitFor(() =>
      expect(server.callsTo(`GET ${tenantPath('/engagement')}`).length).toBeGreaterThan(1),
    );
  });

  it('denies the audit page without INSIGHTS_AUDIT_READ before any Insights call', async () => {
    open('/association/insights/audit', admin);
    expect(await screen.findByText('Bạn chưa được cấp quyền cho mục này.')).toBeInTheDocument();
    expect(insightsCalls()).toHaveLength(0);
  });

  it('filters audit evidence by correlation id and validates UUID filters locally', async () => {
    setup(tenantAuthority(['INSIGHTS_AUDIT_READ']));
    const event = {
      auditEventId: membership,
      tenantId: tenant,
      category: 'SECURITY',
      action: 'LOGIN_FAILED',
      actorType: 'ACCOUNT',
      actorId: company,
      resourceType: 'ACCOUNT',
      resourceId: null,
      result: 'FAILURE',
      ipAddress: null,
      correlationId: correlation,
      metadata: '{"reason":"bad password"}',
      occurredAt: '2026-10-01T00:00:00Z',
      ingestedAt: '2026-10-01T00:00:01Z',
    };
    server.on(`GET ${tenantPath('/audit')}`, () => ({
      status: 200,
      body: { items: [event], page: 1, size: 50, total: 1 },
    }));
    const { user } = open('/association/insights/audit', admin);
    expect(await screen.findByText('LOGIN_FAILED')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xem sự kiện cùng mã' }));
    expect(await screen.findByDisplayValue(correlation)).toBeInTheDocument();
    await waitFor(() => expect(server.callsTo(`GET ${tenantPath('/audit')}`).length).toBe(2));

    const before = server.callsTo(`GET ${tenantPath('/audit')}`).length;
    await user.clear(screen.getByLabelText('Mã người thực hiện'));
    await user.type(screen.getByLabelText('Mã người thực hiện'), 'not-a-uuid');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));
    expect(await screen.findByText('Mã phải đúng định dạng UUID.')).toBeInTheDocument();
    expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(before);
  });

  it.each(['MEMBERSHIP', 'ENGAGEMENT'])(
    'follows %s export from QUEUED to READY and downloads it with the bearer token',
    async (code) => {
      setup(tenantAuthority(['INSIGHTS_REPORT_READ', 'INSIGHTS_EXPORT']));
      const jobId = '55555555-5555-4555-8555-555555555555';
      const status = (value: string) => ({
        id: jobId,
        kind: code,
        status: value,
        format: 'CSV',
        requestedAt: '2026-10-01T00:00:00Z',
        completedAt: value === 'READY' ? '2026-10-01T00:00:05Z' : null,
        expiresAt: value === 'READY' ? '2026-10-01T01:00:05Z' : null,
        checksum: null,
      });
      server.on(`GET ${tenantPath(`/reports/${code}`)}`, () => ({
        status: 200,
        body: report(
          code,
          [row(code === 'ENGAGEMENT' ? 'ENGAGEMENT_SCORE' : 'MEMBERSHIP_ACTIVE', 42)],
          [],
          code === 'ENGAGEMENT' ? 'LATEST_AI_PROJECTION' : 'OBSERVED_DATA',
        ),
      }));
      server.on(`POST ${tenantPath('/report-exports')}`, () => ({
        status: 202,
        body: status('QUEUED'),
      }));
      server.on(`GET ${tenantPath(`/report-exports/${jobId}`)}`, () => ({
        status: 200,
        body: status('READY'),
      }));
      server.on(`GET ${tenantPath(`/report-exports/${jobId}/download`)}`, () => ({
        status: 200,
        body: { csv: true },
      }));
      const created: string[] = [];
      URL.createObjectURL = (() => {
        created.push('blob');
        return 'blob:test';
      }) as typeof URL.createObjectURL;
      URL.revokeObjectURL = () => undefined;
      const { user } = open(`/association/insights/reports/${code}`, admin);
      await user.click(await screen.findByRole('button', { name: 'Yêu cầu xuất tệp' }));
      expect(await screen.findByText('Đang chờ xử lý')).toBeInTheDocument();
      expect(server.callsTo(`POST ${tenantPath('/report-exports')}`)[0]?.body).toMatchObject({
        reportCode: code,
        format: 'CSV',
      });
      expect(await screen.findByText('Sẵn sàng tải', {}, { timeout: 6000 })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Tải tệp' }));
      await waitFor(() => expect(created).toHaveLength(1));
      const download = server.callsTo(`GET ${tenantPath(`/report-exports/${jobId}/download`)}`)[0];
      expect(download?.authorization).toMatch(/^Bearer /);
    },
    15_000,
  );

  it('reports a FAILED export without inventing a reason', async () => {
    setup(tenantAuthority(['INSIGHTS_REPORT_READ', 'INSIGHTS_EXPORT']));
    const jobId = '66666666-6666-4666-8666-666666666666';
    const job = (value: string) => ({
      id: jobId,
      kind: 'ENGAGEMENT',
      status: value,
      format: 'CSV',
      requestedAt: '2026-10-01T00:00:00Z',
      completedAt: null,
      expiresAt: null,
      checksum: null,
    });
    server.on(`GET ${tenantPath('/reports/ENGAGEMENT')}`, () => ({
      status: 200,
      body: report('ENGAGEMENT', [], [], 'NOT_AVAILABLE'),
    }));
    server.on(`POST ${tenantPath('/report-exports')}`, () => ({
      status: 202,
      body: job('QUEUED'),
    }));
    server.on(`GET ${tenantPath(`/report-exports/${jobId}`)}`, () => ({
      status: 200,
      body: job('FAILED'),
    }));
    const { user } = open('/association/insights/reports/ENGAGEMENT', admin);
    expect(await screen.findByRole('button', { name: 'Yêu cầu xuất tệp' })).toBeInTheDocument();
    expect(screen.queryByText(/chưa được hệ thống hỗ trợ/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yêu cầu xuất tệp' }));
    expect(await screen.findByText('Không tạo được', {}, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.getByText(/Không có thông tin lý do chi tiết/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tải tệp' })).not.toBeInTheDocument();
  }, 15_000);

  it('explains a full export queue (429)', async () => {
    setup(tenantAuthority(['INSIGHTS_REPORT_READ', 'INSIGHTS_EXPORT']));
    server.on(`GET ${tenantPath('/reports/MEMBERSHIP')}`, () => ({
      status: 200,
      body: report('MEMBERSHIP', []),
    }));
    server.on(`POST ${tenantPath('/report-exports')}`, () => problem(429, 'EXPORT_QUEUE_FULL'));
    const { user } = open('/association/insights/reports/MEMBERSHIP', admin);
    await user.click(await screen.findByRole('button', { name: 'Yêu cầu xuất tệp' }));
    expect(await screen.findByText(/quá nhiều yêu cầu xuất chưa hoàn tất/)).toBeInTheDocument();
  });
});

describe('Insights role boundaries', () => {
  it('gives BUSINESS_OWNER no Insights area', async () => {
    setup(platformPermissions([]));
    open('/business/insights', owner);
    expect((await screen.findAllByText(/404|Không tìm thấy/)).length).toBeGreaterThan(0);
    expect(insightsCalls()).toHaveLength(0);
  });

  it('shows SUPER_ADMIN platform-level reports from the admin route with supported aggregation families only', async () => {
    setup({
      ...platformPermissions(['SUPER_ADMIN']),
      permissions: ['INSIGHTS_REPORT_READ', 'INSIGHTS_AUDIT_READ'],
    });
    server.on(`GET ${adminPath('/reports/PLATFORM')}`, () => ({
      status: 200,
      body: { ...report('PLATFORM', [row('TENANTS_ACTIVE', 12)]), tenantId: null },
    }));
    open('/admin/insights', superAdmin);
    expect(screen.queryByText('PLATFORM AGGREGATION CONTRACT GAP')).not.toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Hội viên' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Thanh toán' })).not.toBeInTheDocument();
    expect(await screen.findByText('Hiệp hội đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    server.on(`GET ${adminPath('/reports/MEMBERSHIP')}`, () => ({
      status: 200,
      body: {
        ...report('MEMBERSHIP', [row('MEMBERSHIP_ACTIVE', 3)]),
        tenantId: null,
        aggregationScope: 'SYNCED_TENANTS',
        sourceTenantCount: 2,
      },
    }));
    await (
      await import('@testing-library/user-event')
    ).default
      .setup()
      .selectOptions(screen.getByLabelText('Báo cáo'), 'MEMBERSHIP');
    expect(await screen.findByText(/Tổng hợp từ 2 hiệp hội/)).toBeInTheDocument();
    expect(server.callsTo(`GET ${adminPath('/reports/MEMBERSHIP')}`)).toHaveLength(1);
    // Admin calls carry no tenant segment, and no per-tenant fan-out happens in the browser.
    expect(insightsCalls().every((request) => request.path.startsWith(adminPath('')))).toBe(true);
  });
});
