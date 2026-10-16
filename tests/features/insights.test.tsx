import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

const narrativeJob = (
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED',
  errorCode: string | null = null,
) => ({
  jobId: '55555555-5555-4555-8555-555555555555',
  tenantId: tenant,
  companyId: company,
  status,
  requestedAt: '2026-10-01T00:00:00Z',
  startedAt: null,
  completedAt: status === 'SUCCEEDED' || status === 'FAILED' ? '2026-10-01T00:00:01Z' : null,
  retryAfterSeconds: 2,
  result:
    status === 'SUCCEEDED'
      ? {
          analysisId: correlation,
          engagementLevel: 'LOW',
          rationaleText: 'Hội viên ít tham gia các hoạt động gần đây.',
          duplicate: false,
        }
      : null,
  errorCode,
});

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

const queryCalls = (path: string) =>
  vi
    .mocked(fetch)
    .mock.calls.map(([input]) => new URL(String(input), 'http://localhost'))
    .filter((url) => url.pathname === path);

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

  it('keeps the selected dashboard period when opening a detailed report', async () => {
    for (const code of ['MEMBERSHIP', 'EVENT_AND_COMMUNICATION', 'TRADE_PROMOTION']) {
      server.on(`GET ${tenantPath(`/reports/${code}`)}`, () => ({
        status: 200,
        body: report(code, [row('MEMBERSHIP_ACTIVE', 42)]),
      }));
    }
    const { user, router } = open('/association/insights', admin);
    const membershipPanel = await screen.findByRole('region', { name: 'Hội viên' });
    await within(membershipPanel).findByText('42');
    await user.click(screen.getByRole('button', { name: '7 ngày gần đây' }));
    await waitFor(() =>
      expect(server.callsTo(`GET ${tenantPath('/reports/MEMBERSHIP')}`)).toHaveLength(2),
    );
    const selected = queryCalls(tenantPath('/reports/MEMBERSHIP')).at(-1)?.searchParams;
    const start = selected?.get('start') ?? selected?.get('Start') ?? '';
    const end = selected?.get('end') ?? selected?.get('End') ?? '';
    expect(Date.parse(end) - Date.parse(start)).toBe(7 * 86_400_000);
    await user.click(within(membershipPanel).getByRole('link', { name: 'Xem báo cáo' }));
    await screen.findByRole('heading', { level: 1, name: 'Hội viên' });
    expect(router.state.location.pathname).toBe('/association/insights/reports/MEMBERSHIP');
    await waitFor(() =>
      expect(server.callsTo(`GET ${tenantPath('/reports/MEMBERSHIP')}`)).toHaveLength(3),
    );
    const detail = queryCalls(tenantPath('/reports/MEMBERSHIP')).at(-1)?.searchParams;
    expect(detail?.get('start') ?? detail?.get('Start')).toBe(start);
    expect(detail?.get('end') ?? detail?.get('End')).toBe(end);
  });

  it('does not invent a dashboard total from dimensional data', async () => {
    server.on(`GET ${tenantPath('/reports/MEMBERSHIP')}`, () => ({
      status: 200,
      body: report('MEMBERSHIP', [
        row('MEMBERSHIP_ACTIVE', 13, {
          dimensionType: 'MEMBERSHIP_PACKAGE',
          dimensionId: membership,
          dimensionLabel: 'Gói cơ bản',
        }),
      ]),
    }));
    open('/association/insights', admin);
    const panel = await screen.findByRole('region', { name: 'Hội viên' });
    expect(
      await within(panel).findByText('Có số liệu theo nhóm. Mở báo cáo để xem chi tiết.'),
    ).toBeInTheDocument();
    expect(within(panel).queryByText('13')).not.toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Xem báo cáo' })).toBeInTheDocument();
  });

  it('shows Backend risk levels and analyzes only a listed company, then reloads the list', async () => {
    const projection = {
      engagementRiskProjectionId: correlation,
      tenantId: tenant,
      companyId: company,
      membershipId: membership,
      score: 35,
      riskLevel: 'HIGH',
      availablePoints: 100,
      renewalStatus: 'ACTIVE',
      membershipEndsAt: '2026-11-01T00:00:00Z',
      renewed: false,
      explanationSummary: 'Ít tham gia sự kiện trong 30 ngày.',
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
    expect(await screen.findByLabelText('Điểm hoạt động 30 ngày')).toHaveTextContent('35/100');
    const detail = screen.getByText('Chi tiết hoạt động và giải thích AI').closest('details');
    expect(detail).not.toHaveAttribute('open');
    expect(screen.getByLabelText('Thang điểm hoạt động')).toHaveAttribute('value', '35');
    expect(server.callsTo(`GET ${tenantPath('/reports/ENGAGEMENT')}`)).toHaveLength(0);
    await user.click(screen.getByText('Chi tiết hoạt động và giải thích AI'));
    expect(detail).toHaveAttribute('open');
    expect(screen.getByText('Hoạt động thấp', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Ít tham gia sự kiện trong 30 ngày.')).toBeInTheDocument();
    expect(screen.getByLabelText('Tình trạng gói')).toHaveTextContent('Còn hiệu lực');
    await user.click(screen.getByRole('button', { name: 'Tính lại' }));
    expect(await screen.findByText('Đã cập nhật kết quả tính mới.')).toBeInTheDocument();
    expect(
      server.callsTo(`POST ${tenantPath(`/engagement/${company}/analyze`)}`)[0]?.body,
    ).toBeUndefined();
    await waitFor(() =>
      expect(server.callsTo(`GET ${tenantPath('/engagement')}`).length).toBeGreaterThan(1),
    );
    await user.click(screen.getByRole('button', { name: 'Xem báo cáo điểm theo kỳ' }));
    await waitFor(() =>
      expect(server.callsTo(`GET ${tenantPath('/reports/ENGAGEMENT')}`)).toHaveLength(1),
    );
  });

  it.each([
    {
      status: 400,
      code: 'INVALID_CAPABILITY',
      newAttempt: false,
      message:
        'Cấu hình kiểm tra quyền lợi của hệ thống chưa khớp. Vui lòng liên hệ quản trị viên.',
    },
    {
      status: 422,
      code: 'AI_CONTEXT_NOT_FOUND',
      newAttempt: false,
      message: 'Chưa đủ dữ liệu tham chiếu để AI giải thích kết quả của hội viên này.',
    },
    {
      status: 504,
      code: 'AI_PROVIDER_TIMEOUT',
      newAttempt: true,
      message: 'Mô hình AI phản hồi quá thời gian chờ. Vui lòng bấm lại để thử một lần mới.',
    },
    {
      status: 503,
      code: 'AI_PROVIDER_UNAVAILABLE',
      newAttempt: true,
      message: 'Chưa kết nối được nhà cung cấp AI. Vui lòng thử lại.',
    },
    {
      status: 504,
      code: 'AI_DEPENDENCY_TIMEOUT',
      newAttempt: false,
      message: 'Dịch vụ AI chưa phản hồi kịp. Bấm lại để kiểm tra cùng yêu cầu, tránh tạo trùng.',
    },
  ])(
    'retries AI explanation safely and clears the error ($code)',
    async ({ status, code, message, newAttempt }) => {
      server.on(`GET ${tenantPath('/engagement')}`, () => ({
        status: 200,
        body: {
          items: [
            {
              engagementRiskProjectionId: correlation,
              tenantId: tenant,
              companyId: company,
              membershipId: membership,
              score: 35,
              riskLevel: 'HIGH',
              availablePoints: 100,
              renewalStatus: 'ACTIVE',
              membershipEndsAt: '2026-11-01T00:00:00Z',
              renewed: false,
              explanationSummary: 'Ít tham gia.',
              sourceCalculatedAt: '2026-10-01T00:00:00Z',
              updatedAt: '2026-10-01T00:00:00Z',
            },
          ],
          page: 1,
          size: 20,
          total: 1,
        },
      }));
      server.on(`GET ${tenantPath('/reports/ENGAGEMENT')}`, () => ({
        status: 200,
        body: report('ENGAGEMENT', [], [], 'NOT_AVAILABLE'),
      }));
      const path = tenantPath(`/engagement/${company}/ai-analysis`);
      server.on(`POST ${path}`, () =>
        newAttempt
          ? { status: 200, body: narrativeJob('FAILED', code) }
          : { status, body: { code } },
      );
      const { user } = open('/association/insights/engagement', admin);
      const button = await screen.findByRole('button', { name: 'AI giải thích kết quả' });
      await user.click(button);
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByText(/Bộ lọc không hợp lệ/)).not.toBeInTheDocument();
      const first = server.callsTo(`POST ${path}`)[0]?.body;
      expect(first).toEqual({ clientRequestId: expect.stringMatching(/^[0-9a-f-]{36}$/i) });
      server.on(`POST ${path}`, () => ({
        status: 200,
        body: narrativeJob('SUCCEEDED'),
      }));
      await user.click(
        screen.getByRole('button', {
          name: newAttempt ? 'Thử phân tích lại' : 'AI giải thích kết quả',
        }),
      );
      expect(
        await screen.findByText('Hội viên ít tham gia các hoạt động gần đây.'),
      ).toBeInTheDocument();
      expect(screen.queryByText(message)).not.toBeInTheDocument();
      const second = server.callsTo(`POST ${path}`)[1]?.body;
      if (newAttempt) expect(second).not.toEqual(first);
      else expect(second).toEqual(first);
    },
  );

  it('shows accepted AI work immediately, keeps other controls usable and renders the polled result', async () => {
    server.on(`GET ${tenantPath('/engagement')}`, () => ({
      status: 200,
      body: {
        items: [
          {
            engagementRiskProjectionId: correlation,
            tenantId: tenant,
            companyId: company,
            membershipId: membership,
            score: 35,
            riskLevel: 'HIGH',
            availablePoints: 100,
            renewalStatus: 'ACTIVE',
            membershipEndsAt: null,
            renewed: false,
            sourceCalculatedAt: '2026-10-01T00:00:00Z',
            updatedAt: '2026-10-01T00:00:00Z',
          },
        ],
        page: 1,
        size: 20,
        total: 1,
      },
    }));
    server.on(`POST ${tenantPath(`/engagement/${company}/ai-analysis`)}`, () => ({
      status: 202,
      body: narrativeJob('QUEUED'),
    }));
    let complete!: (reply: { status: number; body: ReturnType<typeof narrativeJob> }) => void;
    server.on(
      `GET ${tenantPath('/engagement/ai-analysis/jobs/55555555-5555-4555-8555-555555555555')}`,
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    const { user } = open('/association/insights/engagement', admin);
    await user.click(await screen.findByRole('button', { name: 'AI giải thích kết quả' }));
    expect(
      await screen.findByText('Đang phân tích. Bạn có thể tiếp tục sử dụng trang.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tính lại' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'AI giải thích kết quả' })).toBeDisabled();
    await waitFor(() => expect(complete).toBeTypeOf('function'));
    complete({ status: 200, body: narrativeJob('SUCCEEDED') });
    expect(
      await screen.findByText('Hội viên ít tham gia các hoạt động gần đây.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Đang phân tích. Bạn có thể tiếp tục sử dụng trang.'),
    ).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${tenantPath(`/engagement/${company}/ai-analysis`)}`)).toHaveLength(
      1,
    );
  });

  it('does not request engagement or AI jobs without the live read permission', async () => {
    setup(tenantAuthority([]));
    open('/association/insights/engagement', admin);
    expect(await screen.findByText('Bạn chưa được cấp quyền cho mục này.')).toBeInTheDocument();
    expect(insightsCalls()).toHaveLength(0);
  });

  it('shows normalized activity, zero measurements and excluded criteria, and saves only supported policy fields', async () => {
    const policy = {
      tenantId: tenant,
      inherited: true,
      windowDays: 30,
      baseScore: 0,
      lowThreshold: 65,
      mediumThreshold: 30,
      expiringWithinDays: 20,
      autoAnalysisEnabled: true,
      analysisIntervalHours: 12,
      notifyOnHighRisk: true,
      version: 4,
      updatedAt: '2026-10-01T00:00:00Z',
      weights: [
        { code: 'EVENTS_ATTENDED', weight: 10, cap: 3 },
        { code: 'COMMUNITY_PARTICIPATIONS', weight: 5, cap: 2 },
        { code: 'OWNER_SIGNED_IN', weight: 15, cap: 1 },
      ],
    };
    const signals = [
      {
        code: 'EVENTS_ATTENDED',
        name: 'Tham dự sự kiện',
        sourceService: 'community-event-service',
      },
      {
        code: 'COMMUNITY_PARTICIPATIONS',
        name: 'Khảo sát và biểu quyết',
        sourceService: 'community-event-service',
      },
      { code: 'OWNER_SIGNED_IN', name: 'Đăng nhập ứng dụng', sourceService: 'iam-service' },
    ].map((signal, index) => ({
      ...signal,
      description: null,
      direction: 'POSITIVE',
      status: 'ACTIVE',
      displayOrder: index,
      version: 1,
    }));
    server.on(`GET ${tenantPath('/engagement')}`, () => ({
      status: 200,
      body: {
        items: [
          {
            engagementRiskProjectionId: correlation,
            tenantId: tenant,
            companyId: company,
            membershipId: membership,
            score: 66.67,
            riskLevel: 'LOW',
            availablePoints: 45,
            renewalStatus: 'EXPIRING',
            membershipEndsAt: '2026-10-15T00:00:00Z',
            renewed: false,
            explanationSummary: 'Hoạt động trong 30 ngày.',
            sourceCalculatedAt: '2026-10-01T00:00:00Z',
            updatedAt: '2026-10-01T00:00:00Z',
            policyVersion: 'platform:4',
            windowDays: 30,
            highRiskNotifiedAt: '2026-10-01T00:00:01Z',
            contributionsJson: JSON.stringify([
              { code: 'EVENTS_ATTENDED', value: 3, points: 30, available: true },
              { code: 'COMMUNITY_PARTICIPATIONS', value: 0, points: 0, available: false },
              { code: 'OWNER_SIGNED_IN', value: 0, points: 0, available: true },
            ]),
          },
        ],
        page: 1,
        size: 20,
        total: 1,
      },
    }));
    server.on(`GET ${tenantPath('/reports/ENGAGEMENT')}`, () => ({
      status: 200,
      body: report('ENGAGEMENT', [], [], 'NOT_AVAILABLE'),
    }));
    server.on(`GET ${tenantPath('/engagement-policy')}`, () => ({ status: 200, body: policy }));
    server.on(`GET ${tenantPath('/engagement-signals')}`, () => ({ status: 200, body: signals }));
    server.on(`PUT ${tenantPath('/engagement-policy')}`, () => ({
      status: 200,
      body: { ...policy, inherited: false, version: 1 },
    }));
    const { user } = open('/association/insights/engagement', admin);
    expect(await screen.findByText(/cao từ 65, trung bình từ 30 đến dưới 65/)).toBeInTheDocument();
    expect(screen.getByLabelText('Điểm hoạt động 30 ngày')).toHaveTextContent('66,67/100');
    const contributions = screen.getByRole('list', { name: 'Chi tiết tiêu chí hoạt động' });
    expect(within(contributions).getByText('Tham dự sự kiện: 3 (+30 điểm)')).toBeInTheDocument();
    expect(
      within(contributions).getByText('Khảo sát và biểu quyết: Không áp dụng trong kỳ'),
    ).toBeInTheDocument();
    expect(within(contributions).getByText('Đăng nhập ứng dụng: 0 (+0 điểm)')).toBeInTheDocument();
    expect(screen.getByText(/quy đổi theo 45 điểm tối đa/)).toBeInTheDocument();
    expect(screen.getByLabelText('Tình trạng gói')).toHaveTextContent('Sắp hết hạn');
    expect(screen.getByLabelText('Tình trạng gói')).toHaveTextContent(
      'Không ảnh hưởng điểm hoạt động',
    );
    expect(screen.queryByLabelText(/Số ngày phân tích|Điểm nền/)).not.toBeInTheDocument();
    expect(screen.queryByText('Hóa đơn quá hạn')).not.toBeInTheDocument();
    const cap = screen.getByLabelText('Tính tối đa – Tham dự sự kiện');
    expect(cap).toHaveAttribute('step', '1');
    expect(cap).toHaveAttribute('min', '1');
    await user.clear(cap);
    await user.type(cap, '0.5');
    await user.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    expect(
      await screen.findByText('Số lần tối đa phải là số nguyên từ 1 đến 1.000.000.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`PUT ${tenantPath('/engagement-policy')}`)).toHaveLength(0);
    await user.clear(cap);
    await user.type(cap, '3');
    await user.click(screen.getByRole('checkbox', { name: 'Đăng nhập ứng dụng' }));
    const threshold = screen.getByLabelText('Ngưỡng hoạt động cao');
    await user.clear(threshold);
    await user.type(threshold, '70');
    await user.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    expect(await screen.findByText('Đã lưu chính sách đánh giá.')).toBeInTheDocument();
    const body = server.callsTo(`PUT ${tenantPath('/engagement-policy')}`)[0]?.body;
    expect(body).toMatchObject({
      expectedVersion: null,
      windowDays: 30,
      baseScore: 0,
      lowThreshold: 70,
      mediumThreshold: 30,
      expiringWithinDays: 20,
      weights: [
        { code: 'EVENTS_ATTENDED', weight: 10, cap: 3 },
        { code: 'COMMUNITY_PARTICIPATIONS', weight: 5, cap: 2 },
      ],
    });
  });

  it.each([
    { score: null, level: 'UNKNOWN', renewal: 'EXPIRED', expected: '—', disabled: true },
    { score: 0, level: 'HIGH', renewal: 'ACTIVE', expected: '0/100', disabled: false },
    { score: 100, level: 'LOW', renewal: 'EXPIRING', expected: '100/100', disabled: false },
  ])(
    'keeps renewal independent from activity and never turns insufficient data into zero ($level)',
    async ({ score, level, renewal, expected, disabled }) => {
      server.on(`GET ${tenantPath('/engagement')}`, () => ({
        status: 200,
        body: {
          items: [
            {
              engagementRiskProjectionId: correlation,
              tenantId: tenant,
              companyId: company,
              membershipId: membership,
              score,
              riskLevel: level,
              availablePoints: score === null ? 15 : 100,
              renewalStatus: renewal,
              membershipEndsAt: '2026-10-15T00:00:00Z',
              renewed: true,
              explanationSummary: null,
              sourceCalculatedAt: '2026-10-01T00:00:00Z',
              updatedAt: '2026-10-01T00:00:00Z',
              contributionsJson: JSON.stringify([
                { code: 'EVENTS_ATTENDED', value: 0, points: 0, available: false },
              ]),
            },
          ],
          page: 1,
          size: 20,
          total: 1,
        },
      }));
      server.on(`GET ${tenantPath('/reports/ENGAGEMENT')}`, () => ({
        status: 200,
        body: report('ENGAGEMENT', [], [], 'NOT_AVAILABLE'),
      }));
      open('/association/insights/engagement', admin);
      expect(await screen.findByLabelText('Điểm hoạt động 30 ngày')).toHaveTextContent(expected);
      expect(screen.getByLabelText('Tình trạng gói')).toHaveTextContent('Đã mua kỳ tiếp theo');
      const explain = screen.getByRole('button', { name: 'AI giải thích kết quả' });
      if (disabled) {
        expect(explain).toBeDisabled();
        expect(screen.getByText(/Đăng nhập đơn thuần chưa đủ/)).toBeInTheDocument();
      } else expect(explain).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Tính lại' })).toBeEnabled();
      expect(
        server.callsTo(`POST ${tenantPath(`/engagement/${company}/ai-analysis`)}`),
      ).toHaveLength(0);
    },
  );

  it('denies the audit page without INSIGHTS_AUDIT_READ before any Insights call', async () => {
    open('/association/insights/audit', admin);
    expect(await screen.findByText('Bạn chưa được cấp quyền cho mục này.')).toBeInTheDocument();
    expect(insightsCalls()).toHaveLength(0);
  });

  it('searches all audit pages on the server and includes the same keyword in CSV export', async () => {
    setup({
      ...platformPermissions(['SUPER_ADMIN']),
      permissions: ['INSIGHTS_AUDIT_READ', 'INSIGHTS_EXPORT'],
    });
    server.on(`GET ${adminPath('/audit')}`, () => ({
      status: 200,
      body: { items: [], page: 1, size: 50, total: 0 },
    }));
    server.on(`POST ${adminPath('/audit-exports')}`, () => ({
      status: 200,
      body: {
        id: membership,
        kind: 'AUDIT',
        status: 'FAILED',
        format: 'CSV',
        requestedAt: '2026-10-11T00:00:00Z',
        completedAt: null,
        expiresAt: null,
        checksum: null,
      },
    }));
    const { user } = open('/admin/insights/audit', superAdmin);
    await screen.findByPlaceholderText(/Tìm mã hành động/);
    await user.type(screen.getByPlaceholderText(/Tìm mã hành động/), 'LOGIN');
    await waitFor(() =>
      expect(queryCalls(adminPath('/audit')).at(-1)?.searchParams.get('Search')).toBe('LOGIN'),
    );
    expect(queryCalls(adminPath('/audit')).at(-1)?.searchParams.get('Page')).toBe('1');
    await user.click(screen.getByRole('button', { name: 'Yêu cầu xuất CSV' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${adminPath('/audit-exports')}`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${adminPath('/audit-exports')}`)[0]?.body).toMatchObject({
      search: 'LOGIN',
    });
  });

  it('applies simple audit filters on the server, preserves them for paging/export and clears them', async () => {
    setup(tenantAuthority(['INSIGHTS_AUDIT_READ', 'INSIGHTS_EXPORT']));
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
      body: {
        items: [event],
        page: Number(queryCalls(tenantPath('/audit')).at(-1)?.searchParams.get('Page') ?? 1),
        size: 50,
        total: 101,
      },
    }));
    const { user } = open('/association/insights/audit', admin);
    expect(await screen.findByText('Đăng nhập thất bại')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem sự kiện cùng mã' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Mã/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Bộ lọc nâng cao')).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(1);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lịch sử hoạt động' }),
    ).toBeInTheDocument();
    // Category and result selections apply immediately on the server.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Nhóm hoạt động' }), 'SECURITY');
    await waitFor(() => expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(2));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Kết quả' }), 'FAILURE');
    await waitFor(() => expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(3));
    // Custom dates are only applied when confirmed.
    await user.click(screen.getByRole('button', { name: /Tùy chỉnh ngày/ }));
    fireEvent.change(screen.getByLabelText('Từ ngày (UTC)'), { target: { value: '2026-09-01' } });
    fireEvent.change(screen.getByLabelText('Đến ngày (UTC)'), { target: { value: '2026-09-30' } });
    expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Áp dụng ngày' }));
    await waitFor(() => expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(4));
    const query = queryCalls(tenantPath('/audit')).at(-1)?.searchParams;
    expect(query?.get('Start')).toBe('2026-09-01T00:00:00.000Z');
    expect(query?.get('End')).toBe('2026-10-01T00:00:00.000Z');
    expect(query?.get('Category')).toBe('SECURITY');
    expect(query?.get('Result')).toBe('FAILURE');
    for (const key of ['Action', 'ResourceType', 'ResourceId', 'ActorId', 'CorrelationId']) {
      expect(query?.has(key)).toBe(false);
    }
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(5));
    expect(queryCalls(tenantPath('/audit')).at(-1)?.searchParams.get('Page')).toBe('2');
    expect(queryCalls(tenantPath('/audit')).at(-1)?.searchParams.get('Category')).toBe('SECURITY');
    server.on(`POST ${tenantPath('/audit-exports')}`, () => ({
      status: 202,
      body: {
        id: correlation,
        kind: 'AUDIT',
        status: 'QUEUED',
        format: 'CSV',
        requestedAt: '2026-10-11T07:00:00Z',
      },
    }));
    // Export follows the applied filters.
    await user.click(screen.getByRole('button', { name: 'Yêu cầu xuất CSV' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${tenantPath('/audit-exports')}`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${tenantPath('/audit-exports')}`)[0]?.body).toMatchObject({
      category: 'SECURITY',
      result: 'FAILURE',
      start: '2026-09-01T00:00:00.000Z',
      end: '2026-10-01T00:00:00.000Z',
      correlationId: null,
    });
    await user.click(screen.getByRole('button', { name: 'Đặt lại' }));
    await waitFor(() => expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(6));
    const reset = queryCalls(tenantPath('/audit')).at(-1)?.searchParams;
    expect(reset?.has('Category')).toBe(false);
    expect(reset?.has('Result')).toBe(false);
    expect(reset?.get('Page')).toBe('1');
    expect(screen.queryByRole('button', { name: 'Đặt lại' })).not.toBeInTheDocument();
    // Invalid dates must not discard the applied list or issue another backend request.
    await user.click(screen.getByRole('button', { name: /Tùy chỉnh ngày/ }));
    fireEvent.change(screen.getByLabelText('Từ ngày (UTC)'), { target: { value: '2026-10-02' } });
    fireEvent.change(screen.getByLabelText('Đến ngày (UTC)'), { target: { value: '2026-10-01' } });
    await user.click(screen.getByRole('button', { name: 'Áp dụng ngày' }));
    expect(await screen.findByText(/ngày bắt đầu không sau ngày kết thúc/)).toBeInTheDocument();
    expect(server.callsTo(`GET ${tenantPath('/audit')}`)).toHaveLength(6);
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
  it.each([false, true])(
    'resolves SA actor names once per account and keeps log visible on IAM failure=%s',
    async (failure) => {
      setup({
        ...platformPermissions(['SUPER_ADMIN']),
        permissions: ['INSIGHTS_AUDIT_READ', 'iam.accounts.read'],
      });
      const event = {
        auditEventId: membership,
        tenantId: tenant,
        category: 'ADMIN',
        action: 'Tenant_CLOSED',
        actorType: 'ACCOUNT',
        actorId: company,
        resourceType: 'Tenant',
        resourceId: tenant,
        result: 'SUCCESS',
        ipAddress: null,
        correlationId: null,
        metadata: null,
        occurredAt: '2026-10-11T07:01:47Z',
        ingestedAt: '2026-10-11T07:02:00Z',
      };
      server.on(`GET ${adminPath('/audit')}`, () => ({
        status: 200,
        body: {
          items: [
            event,
            { ...event, auditEventId: correlation },
            { ...event, auditEventId: tenant, actorType: 'SYSTEM', actorId: null },
          ],
          page: 1,
          size: 50,
          total: 3,
        },
      }));
      server.on(`GET /iam/api/admin/accounts/${company}`, () =>
        failure
          ? problem(503, 'DEPENDENCY_UNAVAILABLE')
          : {
              status: 200,
              body: { account: { accountId: company, displayName: 'Nguyễn Minh Anh' } },
            },
      );
      open('/admin/insights/audit', superAdmin);
      expect((await screen.findAllByText('Đóng hiệp hội')).length).toBe(3);
      expect(
        (await screen.findAllByText(failure ? 'Chưa lấy được tên tài khoản' : 'Nguyễn Minh Anh'))
          .length,
      ).toBe(2);
      expect(screen.getByRole('cell', { name: 'Hệ thống' })).toBeInTheDocument();
      expect(
        screen.queryByRole('cell', { name: `Tài khoản · ${company}` }),
      ).not.toBeInTheDocument();
      expect(server.callsTo(`GET /iam/api/admin/accounts/${company}`)).toHaveLength(1);
    },
  );

  it('shows tenant close evidence to SA, exposes freshness and reloads without discarding scope', async () => {
    setup({ ...platformPermissions(['SUPER_ADMIN']), permissions: ['INSIGHTS_AUDIT_READ'] });
    let calls = 0;
    server.on(`GET ${adminPath('/audit')}`, () => ({
      status: 200,
      body: {
        items: [
          {
            auditEventId: membership,
            tenantId: tenant,
            category: 'ADMIN',
            action: 'Tenant_CLOSED',
            actorType: 'ACCOUNT',
            actorId: company,
            resourceType: 'Tenant',
            resourceId: tenant,
            result: 'SUCCESS',
            ipAddress: null,
            correlationId: null,
            metadata: null,
            occurredAt: '2026-10-11T07:01:47Z',
            ingestedAt: '2026-10-11T07:02:00Z',
          },
        ],
        page: 1,
        size: 50,
        total: 1,
        synchronization: {
          status: ++calls === 1 ? 'UPDATED' : 'UNAVAILABLE',
          lastSynchronizedAt: '2026-10-11T07:02:00Z',
        },
      },
    }));
    const { user } = open('/admin/insights/audit', superAdmin);
    expect(await screen.findByText('Đóng hiệp hội')).toBeInTheDocument();
    expect(await screen.findByText('Chưa lấy được tên tài khoản')).toBeInTheDocument();
    expect(server.callsTo(`GET /iam/api/admin/accounts/${company}`)).toHaveLength(0);

    expect(within(screen.getByRole('table')).getByText('Thành công')).toBeInTheDocument();
    expect(screen.getByText(/Cập nhật hoạt động quản lý hiệp hội lúc/)).toBeInTheDocument();
    await user.click(screen.getByText('Xem chi tiết'));
    expect(screen.getByText('Tài nguyên: Hiệp hội')).toBeInTheDocument();
    expect(screen.getByText('Mã tài nguyên (Resource ID)')).toBeInTheDocument();
    expect(screen.getAllByText(tenant).length).toBeGreaterThan(0);
    // A source without a correlation code shows no empty trace row.
    expect(screen.queryByText('Mã tương quan (Trace ID)')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tải lại nhật ký' }));
    expect(
      await screen.findByText(/Chưa cập nhật được hoạt động quản lý hiệp hội/),
    ).toBeInTheDocument();
    // The applied list stays visible after a failed refresh.
    expect(within(screen.getByRole('table')).getByText('Đóng hiệp hội')).toBeInTheDocument();
    expect(server.callsTo(`GET ${adminPath('/audit')}`)).toHaveLength(2);
    expect(insightsCalls().every((request) => request.path.startsWith(adminPath('')))).toBe(true);
  });

  it('applies a report date preset explicitly and sends an inclusive UTC range without changing the report family', async () => {
    setup({ ...platformPermissions(['SUPER_ADMIN']), permissions: ['INSIGHTS_REPORT_READ'] });
    server.on(`GET ${adminPath('/reports/PLATFORM')}`, () => ({
      status: 200,
      body: { ...report('PLATFORM', [row('TENANTS_ACTIVE', 12)]), tenantId: null },
    }));
    const { user } = open('/admin/insights', superAdmin);
    expect(
      await screen.findByRole('heading', { name: 'Hiệp hội đang hoạt động' }),
    ).toBeInTheDocument();
    expect(server.callsTo(`GET ${adminPath('/reports/PLATFORM')}`)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: '7 ngày qua' }));
    await waitFor(() =>
      expect(server.callsTo(`GET ${adminPath('/reports/PLATFORM')}`)).toHaveLength(2),
    );
    const query = queryCalls(adminPath('/reports/PLATFORM')).at(-1)?.searchParams;
    const start = query?.get('Start') ?? '';
    expect(start).toMatch(/T00:00:00\.000Z$/);
    // Inclusive 7 days: [first day 00:00Z, last day + 1 00:00Z).
    expect(Date.parse(query?.get('End') ?? '') - Date.parse(start)).toBe(7 * 86400000);
    // Reversed dates must not replace the valid report selection.
    await user.click(screen.getByRole('button', { name: /Tùy chỉnh ngày/ }));
    fireEvent.change(screen.getByLabelText('Từ ngày (UTC)'), { target: { value: '2026-10-02' } });
    fireEvent.change(screen.getByLabelText('Đến ngày (UTC)'), { target: { value: '2026-10-01' } });
    await user.click(screen.getByRole('button', { name: 'Áp dụng ngày' }));
    expect(await screen.findByText(/ngày bắt đầu không sau ngày kết thúc/)).toBeInTheDocument();
    expect(server.callsTo(`GET ${adminPath('/reports/PLATFORM')}`)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: '30 ngày qua' }));
    await waitFor(() =>
      expect(server.callsTo(`GET ${adminPath('/reports/PLATFORM')}`)).toHaveLength(3),
    );
    // The report family is unchanged by date changes.
    expect(
      within(screen.getByRole('button', { name: /Tổng quan nền tảng/ })).getByText('Đang hiển thị'),
    ).toBeInTheDocument();
    const resetQuery = queryCalls(adminPath('/reports/PLATFORM')).at(-1)?.searchParams;
    expect(
      Date.parse(resetQuery?.get('End') ?? '') - Date.parse(resetQuery?.get('Start') ?? ''),
    ).toBe(30 * 86400000);
  });

  it('renames SA navigation and drills from an active-tenant highlight into the authoritative tenant list', async () => {
    setup({
      ...platformPermissions(['SUPER_ADMIN']),
      permissions: ['INSIGHTS_REPORT_READ', 'INSIGHTS_AUDIT_READ'],
    });
    server.on(`GET ${adminPath('/reports/PLATFORM')}`, () => ({
      status: 200,
      body: {
        ...report('PLATFORM', [
          row('TENANTS_TOTAL', 2),
          row('TENANTS_ACTIVE', 1),
          row('SUBSCRIPTIONS_ACTIVE', 1),
        ]),
        tenantId: null,
      },
    }));
    const association = {
      tenantId: tenant,
      tenantCode: 'HH-A',
      legalName: 'Hiệp hội Doanh nghiệp A',
      status: 'ACTIVE',
      currentSubscription: null,
    };
    server.on('GET /platform-tenant/api/admin/tenants', () => ({
      status: 200,
      body: { items: [association], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 },
    }));
    const { user } = open('/admin/insights', superAdmin);
    expect(await screen.findByRole('heading', { name: 'Thống kê nền tảng' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Báo cáo nền tảng' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Nhật ký kiểm toán/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Nhật ký hoạt động' }).length).toBeGreaterThan(0);
    expect(await screen.findByRole('link', { name: 'Hiệp hội Doanh nghiệp A' })).toHaveAttribute(
      'href',
      `/admin/tenants/${tenant}`,
    );
    await user.click(screen.getByRole('link', { name: 'Xem hiệp hội đang hoạt động' }));
    await waitFor(() =>
      expect(
        queryCalls('/platform-tenant/api/admin/tenants').at(-1)?.searchParams.get('status'),
      ).toBe('ACTIVE'),
    );
    expect(screen.getByLabelText('Trạng thái hiệp hội')).toHaveValue('ACTIVE');
    await user.selectOptions(screen.getByLabelText('Trạng thái hiệp hội'), 'CLOSED');
    await waitFor(() =>
      expect(
        queryCalls('/platform-tenant/api/admin/tenants').at(-1)?.searchParams.get('status'),
      ).toBe('CLOSED'),
    );
    await user.click(screen.getByRole('link', { name: 'Xem hiệp hội đang hoạt động' }));
    await waitFor(() =>
      expect(
        queryCalls('/platform-tenant/api/admin/tenants').at(-1)?.searchParams.get('status'),
      ).toBe('ACTIVE'),
    );
    expect(screen.getByLabelText('Trạng thái hiệp hội')).toHaveValue('ACTIVE');
    await user.click(screen.getByRole('link', { name: 'Xem kỳ đăng ký của hiệp hội' }));
    await waitFor(() => expect(screen.getByLabelText('Trạng thái hiệp hội')).toHaveValue(''));
    await waitFor(() =>
      expect(
        queryCalls('/platform-tenant/api/admin/tenants').at(-1)?.searchParams.get('status'),
      ).toBeNull(),
    );
    expect(screen.getByRole('link', { name: 'Xem hồ sơ Hiệp hội Doanh nghiệp A' })).toHaveAttribute(
      'href',
      `/admin/tenants/${tenant}`,
    );
  });

  it.each([false, true])(
    'shows server tenant breakdown and observed trend without inventing missing data; name lookup failure=%s',
    async (failure) => {
      setup({ ...platformPermissions(['SUPER_ADMIN']), permissions: ['INSIGHTS_REPORT_READ'] });
      const other = '66666666-6666-4666-8666-666666666666';
      server.on(`GET ${adminPath('/reports/PLATFORM')}`, () => ({
        status: 200,
        body: { ...report('PLATFORM', []), tenantId: null },
      }));
      const metric = (value: number, code = 'MEMBERSHIP_ACTIVE') => row(code, value);
      server.on(`GET ${adminPath('/reports/MEMBERSHIP')}`, () => ({
        status: 200,
        body: {
          ...report('MEMBERSHIP', [
            row('MEMBERSHIP_ACTIVE', 12, {
              dimensionType: 'OTHER',
              dimensionLabel: 'Tổng từ 2 hiệp hội có số liệu',
            }),
          ]),
          tenantId: null,
          aggregationScope: 'SYNCED_TENANTS',
          sourceTenantCount: 2,
          tenantBreakdown: [
            { tenantId: tenant, metrics: [metric(5), metric(2, 'MEMBERSHIP_SUSPENDED')] },
            { tenantId: other, metrics: [metric(7)] },
          ],
          trend: [
            {
              code: 'MEMBERSHIP_ACTIVE',
              semantics: 'CURRENT_STATE_AT_CAPTURE',
              start: '2026-09-01T00:00:00Z',
              end: '2026-09-02T00:00:00Z',
              value: 5,
              capturedAt: '2026-09-01T12:00:00Z',
              sourceTenantCount: 1,
            },
            {
              code: 'MEMBERSHIP_ACTIVE',
              semantics: 'CURRENT_STATE_AT_CAPTURE',
              start: '2026-09-03T00:00:00Z',
              end: '2026-09-04T00:00:00Z',
              value: 12,
              capturedAt: '2026-09-03T12:00:00Z',
              sourceTenantCount: 2,
            },
          ],
        },
      }));
      for (const [id, legalName] of [
        [tenant, 'Hiệp hội A'],
        [other, 'Hiệp hội B'],
      ]) {
        server.on(`GET /platform-tenant/api/admin/tenants/${id}`, () =>
          failure
            ? problem(503, 'SOURCE_UNAVAILABLE')
            : { status: 200, body: { tenantId: id, legalName } },
        );
      }
      const { user } = open('/admin/insights', superAdmin);
      await user.click(await screen.findByRole('button', { name: /Hội viên & Tài khoản/ }));
      expect(
        await screen.findByRole('region', { name: 'Biểu đồ Hội viên đang hoạt động' }),
      ).toBeInTheDocument();
      expect(screen.getByText('5 · 1 hiệp hội có số liệu')).toBeInTheDocument();
      expect(screen.getByText('12 · 2 hiệp hội có số liệu')).toBeInTheDocument();
      expect(screen.queryByText('2/9/2026')).not.toBeInTheDocument(); // Missing day is not synthesized.
      expect(
        screen.getByText(/biến động tổng số chưa chắc là tăng trưởng thực tế/),
      ).toBeInTheDocument();
      if (failure)
        expect((await screen.findAllByText('Chưa lấy được tên hiệp hội')).length).toBeGreaterThan(
          0,
        );
      else expect(await screen.findByText('Hiệp hội B')).toBeInTheDocument();
      await user.click(screen.getAllByRole('button', { name: /^Xem số liệu/ })[0] as HTMLElement);
      expect(await screen.findByRole('link', { name: 'Mở hồ sơ hiệp hội' })).toHaveAttribute(
        'href',
        `/admin/tenants/${other}`,
      );
      expect(
        screen.getByRole('table', { name: 'Chỉ số của hiệp hội trong kỳ đã chọn' }),
      ).toBeInTheDocument();
      await user.selectOptions(screen.getByLabelText('Chỉ số cần xem'), 'MEMBERSHIP_ACTIVE');
      expect(insightsCalls().every((request) => request.path.startsWith(adminPath('')))).toBe(true);
      expect(server.callsTo(`GET ${tenantPath('/reports/MEMBERSHIP')}`)).toHaveLength(0);
      expect(server.callsTo(`GET /platform-tenant/api/admin/tenants/${tenant}`)).toHaveLength(1);
    },
  );

  it('keeps a single observed day visible and opens the selected metric from an SA highlight', async () => {
    setup({ ...platformPermissions(['SUPER_ADMIN']), permissions: ['INSIGHTS_REPORT_READ'] });
    server.on(`GET ${adminPath('/reports/PLATFORM')}`, () => ({
      status: 200,
      body: { ...report('PLATFORM', []), tenantId: null },
    }));
    server.on(`GET ${adminPath('/reports/MEMBERSHIP')}`, () => ({
      status: 200,
      body: {
        ...report('MEMBERSHIP', [
          row('MEMBERSHIP_ACTIVE', 4, { dimensionType: 'OTHER' }),
          row('MEMBERSHIP_CREATED', 9, { dimensionType: 'OTHER', semantics: 'FLOW_IN_PERIOD' }),
        ]),
        tenantId: null,
        aggregationScope: 'SYNCED_TENANTS',
        sourceTenantCount: 1,
        tenantBreakdown: [],
        trend: [
          {
            code: 'MEMBERSHIP_ACTIVE',
            value: 4,
            semantics: 'CURRENT_STATE_AT_CAPTURE',
            start: '2026-09-03T00:00:00Z',
            end: '2026-09-04T00:00:00Z',
            capturedAt: '2026-09-03T12:00:00Z',
            sourceTenantCount: 1,
          },
          {
            code: 'MEMBERSHIP_CREATED',
            value: 9,
            semantics: 'FLOW_IN_PERIOD',
            start: '2026-09-03T00:00:00Z',
            end: '2026-09-04T00:00:00Z',
            capturedAt: '2026-09-03T12:00:00Z',
            sourceTenantCount: 1,
          },
        ],
      },
    }));
    const { user } = open('/admin/insights', superAdmin);
    await user.click(await screen.findByRole('button', { name: /Hội viên & Tài khoản/ }));
    expect(
      await screen.findByRole('region', { name: 'Biểu đồ Hội viên đang hoạt động' }),
    ).toBeInTheDocument();
    expect(screen.getByText('4 · 1 hiệp hội có số liệu')).toBeInTheDocument();
    await user.click(
      screen.getByRole('link', { name: 'Xem chi tiết Quan hệ hội viên tạo trong kỳ' }),
    );
    expect(screen.getByLabelText('Chỉ số cần xem')).toHaveValue('MEMBERSHIP_CREATED');
    expect(
      screen.getByRole('region', { name: 'Biểu đồ Quan hệ hội viên tạo trong kỳ' }),
    ).toBeInTheDocument();
    expect(screen.getByText('9 · 1 hiệp hội có số liệu')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xuất báo cáo' })).not.toBeInTheDocument();
  });

  it('blocks empty SA exports, enables them after reload and queues the actual report range', async () => {
    setup({
      ...platformPermissions(['SUPER_ADMIN']),
      permissions: ['INSIGHTS_REPORT_READ', 'INSIGHTS_EXPORT'],
    });
    let available = false;
    server.on(`GET ${adminPath('/reports/PLATFORM')}`, () => ({
      status: 200,
      body: {
        ...report(
          'PLATFORM',
          available ? [row('TENANTS_ACTIVE', 2)] : [],
          [],
          available ? 'OBSERVED_DATA' : 'NOT_AVAILABLE',
        ),
        tenantId: null,
      },
    }));
    const job = {
      id: correlation,
      kind: 'PLATFORM',
      status: 'READY',
      format: 'CSV',
      requestedAt: '2026-10-01T00:00:00Z',
      completedAt: '2026-10-01T00:00:00Z',
      expiresAt: null,
      checksum: null,
    };
    server.on(`POST ${adminPath('/report-exports')}`, () => ({ status: 202, body: job }));
    const { user } = open('/admin/insights', superAdmin);
    const exportButton = await screen.findByRole('button', { name: 'Xuất báo cáo' });
    expect(exportButton).toBeDisabled();
    expect(
      await screen.findByText('Chưa có số liệu để xuất. Chọn khoảng ngày khác hoặc tải lại.'),
    ).toBeInTheDocument();
    await user.click(exportButton);
    expect(server.callsTo(`POST ${adminPath('/report-exports')}`)).toHaveLength(0);
    available = true;
    await user.click(screen.getByRole('button', { name: 'Tải lại số liệu' }));
    await waitFor(() => expect(exportButton).toBeEnabled());
    await user.click(exportButton);
    expect(await screen.findByRole('button', { name: 'Tải tệp' })).toBeInTheDocument();
    const query = queryCalls(adminPath('/reports/PLATFORM')).at(-1)?.searchParams;
    expect(server.callsTo(`POST ${adminPath('/report-exports')}`)[0]?.body).toMatchObject({
      reportCode: 'PLATFORM',
      format: 'CSV',
      period: { start: query?.get('Start'), end: query?.get('End') },
    });
    // Changing the date filter must not discard already requested downloads.
    await user.click(screen.getByRole('button', { name: '7 ngày qua' }));
    expect(await screen.findByRole('button', { name: 'Tải tệp' })).toBeInTheDocument();
    expect(server.callsTo(`POST ${adminPath('/report-exports')}`)).toHaveLength(1);
  });

  it('keeps cached SA totals readable but disallows export after a report reload fails', async () => {
    setup({
      ...platformPermissions(['SUPER_ADMIN']),
      permissions: ['INSIGHTS_REPORT_READ', 'INSIGHTS_EXPORT'],
    });
    let fail = false;
    server.on(`GET ${adminPath('/reports/PLATFORM')}`, () =>
      fail
        ? problem(503, 'SOURCE_UNAVAILABLE')
        : {
            status: 200,
            body: { ...report('PLATFORM', [row('TENANTS_ACTIVE', 2)]), tenantId: null },
          },
    );
    const { user } = open('/admin/insights', superAdmin);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xuất báo cáo' })).toBeEnabled());
    fail = true;
    await user.click(screen.getByRole('button', { name: 'Tải lại số liệu' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tải lại số liệu' })).toBeEnabled(),
    );
    expect(screen.getByRole('button', { name: 'Xuất báo cáo' })).toBeDisabled();
    expect(screen.getByRole('heading', { name: 'Hiệp hội đang hoạt động' })).toBeInTheDocument();
    expect(screen.getAllByText('2').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Xuất báo cáo' }));
    expect(server.callsTo(`POST ${adminPath('/report-exports')}`)).toHaveLength(0);
  });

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
    expect(await screen.findByRole('button', { name: /Hội viên & Tài khoản/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thanh toán/ })).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Hiệp hội đang hoạt động' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('12').length).toBeGreaterThan(0);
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
      .click(screen.getByRole('button', { name: /Hội viên & Tài khoản/ }));
    expect(await screen.findByText(/Tổng hợp từ 2 hiệp hội/)).toBeInTheDocument();
    expect(server.callsTo(`GET ${adminPath('/reports/MEMBERSHIP')}`)).toHaveLength(1);
    // Admin calls carry no tenant segment, and no per-tenant fan-out happens in the browser.
    expect(insightsCalls().every((request) => request.path.startsWith(adminPath('')))).toBe(true);
  });
});

describe('Platform engagement policy', () => {
  it('lets Super Admin rename a catalog signal and edit the platform default policy', async () => {
    setup({ ...platformPermissions(['SUPER_ADMIN']), permissions: ['INSIGHTS_REPORT_READ'] });
    const signal = {
      code: 'EVENTS_ATTENDED',
      name: 'Tham dự sự kiện',
      description: null,
      sourceService: 'community-event-service',
      direction: 'POSITIVE',
      status: 'ACTIVE',
      displayOrder: 10,
      version: 2,
    };
    server.on(`GET ${adminPath('/engagement-signals')}`, () => ({ status: 200, body: [signal] }));
    server.on(`GET ${adminPath('/engagement-policy')}`, () => ({
      status: 200,
      body: {
        tenantId: null,
        inherited: false,
        windowDays: 30,
        baseScore: 0,
        lowThreshold: 70,
        mediumThreshold: 40,
        expiringWithinDays: 30,
        autoAnalysisEnabled: true,
        analysisIntervalHours: 24,
        notifyOnHighRisk: true,
        version: 7,
        updatedAt: '2026-10-01T00:00:00Z',
        weights: [{ code: 'EVENTS_ATTENDED', weight: 10, cap: 3 }],
      },
    }));
    server.on(`PUT ${adminPath('/engagement-signals/EVENTS_ATTENDED')}`, () => ({
      status: 200,
      body: { ...signal, name: 'Điểm danh sự kiện', version: 3 },
    }));
    server.on(`PUT ${adminPath('/engagement-policy')}`, () => ({
      status: 409,
      body: { code: 'POLICY_CHANGED' },
    }));
    const { user } = open('/admin/insights/engagement', superAdmin);
    expect(await screen.findByText('Tiêu chí được hỗ trợ')).toBeInTheDocument();
    expect(screen.getByText('Chính sách đánh giá mặc định')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm tín hiệu' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sửa' }));
    expect(screen.queryByLabelText(/Mã tín hiệu|Dịch vụ nguồn|Tác động/)).not.toBeInTheDocument();
    const name = screen.getByLabelText(/Tên hiển thị/);
    await user.clear(name);
    await user.type(name, 'Điểm danh sự kiện');
    await user.click(screen.getByRole('button', { name: 'Lưu tiêu chí' }));
    await waitFor(() =>
      expect(
        server.callsTo(`PUT ${adminPath('/engagement-signals/EVENTS_ATTENDED')}`)[0]?.body,
      ).toMatchObject({
        expectedVersion: 2,
        name: 'Điểm danh sự kiện',
        direction: 'POSITIVE',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    expect(await screen.findByText(/Chính sách vừa được người khác cập nhật/)).toBeInTheDocument();
    expect(server.callsTo(`PUT ${adminPath('/engagement-policy')}`)[0]?.body).toMatchObject({
      expectedVersion: 7,
    });
  });
});
