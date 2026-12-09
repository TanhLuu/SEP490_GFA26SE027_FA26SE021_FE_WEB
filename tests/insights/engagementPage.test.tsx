import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import type {
  EngagementClassification,
  EngagementDashboardPage,
  EngagementDashboardRow,
  EngagementEvaluationResult,
  EngagementFlag,
  EngagementNarrativeJob,
} from '@/features/insights/model/contracts';
import { EngagementPage } from '@/features/insights/pages/EngagementPage';

const api = vi.hoisted(() => ({
  engagement: vi.fn(),
  evaluateEngagement: vi.fn(),
  queueNarrative: vi.fn(),
  narrativeJob: vi.fn(),
}));
vi.mock('@/features/insights/api/insightsApi', () => ({ insightsApi: api }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    account: { id: 'staff-1' },
    accessContext: { status: 'resolved', role: 'CUSTOM' },
  }),
}));
vi.mock('@/features/community', () => ({
  useCommunityAuthority: () => ({ tenantId: 'tenant-1' }),
  When: ({ value }: { value: string }) => <time dateTime={value}>{value}</time>,
}));
vi.mock('@/features/directory', () => ({
  EntityName: ({ name }: { name: string | null }) => <span>{name}</span>,
}));

const firstRun = '2026-12-09T03:00:00Z';
const secondRun = '2026-12-09T03:15:00Z';
const riskTitle = 'Ước tính khả năng không gia hạn';

function member(
  id: string,
  name: string,
  classification: EngagementClassification,
  probability: number | null,
): EngagementDashboardRow & { flag: EngagementFlag } {
  return {
    companyId: id,
    membershipId: `membership-${id}`,
    companyName: name,
    industries: [],
    analyzedAt: null,
    observations: [],
    analysisVersion: null,
    recommendation: null,
    canExplain: probability !== null,
    flag: {
      classification,
      probability,
      reasons: [],
      activities: [],
      daysToTermEnd: 10,
      alreadyRenewed: false,
      evaluatedAt: firstRun,
    },
  };
}

function page(
  items: EngagementDashboardRow[],
  lastEvaluatedAt = firstRun,
  threshold = 0.5,
): EngagementDashboardPage {
  const count = (classification: EngagementClassification) =>
    items.filter((item) => item.flag?.classification === classification).length;
  return {
    items,
    total: items.length,
    page: 1,
    size: 20,
    evaluatedAt: lastEvaluatedAt,
    summary: {
      members: items.length,
      needsAttention: count('NEEDS_ATTENTION'),
      normal: count('NORMAL'),
      insufficientData: count('INSUFFICIENT_DATA'),
      notEvaluated: 0,
      expiringSoon: items.length,
      activeMembers: items.length,
      activeMembersPrevious: items.length,
      needsAttentionPrevious: null,
      lastEvaluatedAt,
    },
    model: {
      modelVersion: 'renewal-test',
      algorithm: 'random_forest',
      threshold: 0.4,
      appliedThreshold: threshold,
      synthetic: true,
      trainedAt: firstRun,
      trainingRows: 600,
      testMetrics: {},
    },
  };
}

function mountPage() {
  render(
    <MemoryRouter>
      <EngagementPage />
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

test('the four member cases show the server classification and the source of model reasons', async () => {
  const user = userEvent.setup();
  const active = member('active', 'Công ty Hoạt động', 'NORMAL', 0.5);
  active.flag.reasons = [
    { code: 'events_attended', effect: 'LOWERS', text: '5 sự kiện trong 30 ngày qua.' },
  ];
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  const missing = member('missing', 'Công ty Thiếu dữ liệu', 'INSUFFICIENT_DATA', null);
  const renewed = member('renewed', 'Công ty Gia hạn', 'NORMAL', null);
  renewed.flag.alreadyRenewed = true;
  renewed.flag.daysToTermEnd = null;
  api.engagement.mockResolvedValue(page([active, quiet, missing, renewed]));

  mountPage();

  const table = within(await screen.findByRole('table'));
  expect(table.getByRole('columnheader', { name: riskTitle })).toBeVisible();
  expect(
    within(table.getByRole('row', { name: /Công ty Ít hoạt động/ })).getByText('Cần quan tâm'),
  ).toBeVisible();
  expect(
    within(table.getByRole('row', { name: /Công ty Thiếu dữ liệu/ })).getByText('Chưa đủ dữ liệu'),
  ).toBeVisible();
  expect(
    within(table.getByRole('row', { name: /Công ty Gia hạn/ })).getByText('Đã gia hạn'),
  ).toBeVisible();
  await user.click(table.getByRole('button', { name: 'Công ty Hoạt động' }));
  const detail = within(screen.getByRole('dialog'));
  expect(detail.getByText('Bình thường')).toBeVisible();
  const risk = within(detail.getByRole('region', { name: riskTitle }));
  expect(risk.getByText('50%')).not.toHaveClass('text-danger');
  expect(risk.getByText(/Vạch đen là ngưỡng gắn cờ 50%/)).toBeVisible();
  expect(risk.getByText('Yếu tố tham khảo từ hồi quy logistic (LR)')).toBeVisible();
  expect(risk.getByText('5 sự kiện trong 30 ngày qua.')).toBeVisible();
});

test('a partial rerun reports the actual count and leaves earlier scores under their original date', async () => {
  const user = userEvent.setup();
  const active = member('active', 'Công ty Hoạt động', 'NORMAL', 0.12);
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  api.engagement
    .mockResolvedValueOnce(page([active, quiet]))
    .mockResolvedValue(
      page(
        [{ ...active, flag: { ...active.flag, evaluatedAt: secondRun } }, quiet],
        secondRun,
        0.9,
      ),
    );
  api.evaluateEngagement.mockResolvedValue({
    tenantId: 'tenant-1',
    evaluatedAt: secondRun,
    members: 2,
    needsAttention: 0,
    insufficientData: 0,
    skipped: 1,
    newlyFlagged: 0,
    modelVersion: 'renewal-test',
  } satisfies EngagementEvaluationResult);
  mountPage();

  await user.click(await screen.findByRole('button', { name: 'Đánh giá lại' }));

  expect(await screen.findByText(/Đã đánh giá 1\/2 hội viên.*1 chưa cập nhật được/)).toBeVisible();
  await screen.findByText(secondRun);
  await user.click(screen.getByRole('button', { name: 'Công ty Ít hoạt động' }));
  const detail = within(screen.getByRole('dialog'));
  expect(detail.getByText(firstRun)).toBeVisible();
  expect(detail.getByText('Đang hiển thị kết quả từ lần đánh giá trước.')).toBeVisible();
  expect(detail.getByText('81%')).toHaveClass('text-danger');
  expect(detail.queryByText(/Vạch đen là ngưỡng/)).toBeNull();
});

test('a 503 from reevaluation keeps the result visible and allows a subsequent retry', async () => {
  const user = userEvent.setup();
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  api.engagement
    .mockResolvedValueOnce(page([quiet]))
    .mockResolvedValue(
      page([{ ...quiet, flag: { ...quiet.flag, evaluatedAt: secondRun } }], secondRun),
    );
  api.evaluateEngagement
    .mockRejectedValueOnce(
      new AppError({ category: 'server', status: 503, code: 'SOURCE_UNAVAILABLE' }),
    )
    .mockResolvedValueOnce({
      tenantId: 'tenant-1',
      evaluatedAt: secondRun,
      members: 1,
      needsAttention: 1,
      insufficientData: 0,
      skipped: 0,
      newlyFlagged: 0,
      modelVersion: 'renewal-test',
    } satisfies EngagementEvaluationResult);
  mountPage();

  const rerun = await screen.findByRole('button', { name: 'Đánh giá lại' });
  await user.click(rerun);

  expect(await screen.findByRole('alert')).toHaveTextContent('Nguồn số liệu đang gián đoạn.');
  expect(within(screen.getByRole('table')).getByText('81%')).toBeVisible();
  expect(api.engagement).toHaveBeenCalledTimes(1);
  await user.click(rerun);
  expect(await screen.findByText(/Đã đánh giá 1\/1 hội viên/)).toBeVisible();
  expect(await screen.findByText(secondRun)).toBeVisible();
});

test('a narrative status failure retains the score and resumes the same job', async () => {
  const user = userEvent.setup();
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  quiet.flag.activities = [{ code: 'EVENTS_ATTENDED', current: 0, previous: 5 }];
  const queued: EngagementNarrativeJob = {
    jobId: '00112233-4455-4677-8899-aabbccddeeff',
    tenantId: 'tenant-1',
    companyId: quiet.companyId,
    status: 'QUEUED',
    requestedAt: firstRun,
    startedAt: null,
    completedAt: null,
    retryAfterSeconds: 1,
    result: null,
    errorCode: null,
  };
  api.engagement.mockResolvedValue(page([quiet]));
  api.queueNarrative.mockResolvedValue(queued);
  api.narrativeJob
    .mockRejectedValueOnce(new AppError({ category: 'server', status: 503 }))
    .mockResolvedValueOnce({ ...queued, status: 'FAILED', errorCode: 'AI_PROVIDER_UNAVAILABLE' });
  mountPage();
  await user.click(await screen.findByRole('button', { name: 'Công ty Ít hoạt động' }));
  const detail = within(screen.getByRole('dialog'));

  await user.click(detail.getByRole('button', { name: 'AI phân tích' }));

  expect(await detail.findByRole('alert')).toHaveTextContent('Dịch vụ báo cáo tạm thời gián đoạn.');
  expect(detail.getByText('81%')).toBeVisible();
  expect(detail.getByText(/trước đó 5/)).toBeVisible();
  await user.click(detail.getByRole('button', { name: 'AI phân tích' }));
  await waitFor(() =>
    expect(detail.getByRole('alert')).toHaveTextContent('Chưa kết nối được nhà cung cấp AI.'),
  );
  expect(api.queueNarrative).toHaveBeenCalledTimes(1);
  expect(api.narrativeJob).toHaveBeenCalledTimes(2);
  expect(api.narrativeJob).toHaveBeenLastCalledWith(
    'tenant-1',
    queued.jobId,
    expect.any(AbortSignal),
  );
  expect(api.evaluateEngagement).not.toHaveBeenCalled();
  expect(detail.getByText('81%')).toBeVisible();
});
