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
  MemberCareActions,
} from '@/features/insights/model/contracts';
import { EngagementPage } from '@/features/insights/pages/EngagementPage';

const api = vi.hoisted(() => ({
  engagement: vi.fn(),
  evaluateEngagement: vi.fn(),
  queueNarrative: vi.fn(),
  narrativeJob: vi.fn(),
  refreshMemberEngagement: vi.fn(),
  careActions: vi.fn(),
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

beforeEach(() => {
  vi.resetAllMocks();
  // Opening a member's detail reads its care actions: none unless the test says so.
  api.careActions.mockResolvedValue(care([]));
});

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
  expect(risk.getByText('Yếu tố ảnh hưởng nhiều nhất đến kết quả của mô hình')).toBeVisible();
  expect(risk.getByText('5 sự kiện trong 30 ngày qua.')).toBeVisible();
});

test('scores are shown by level and a calibrated score reads as members out of a hundred', async () => {
  const user = userEvent.setup();
  const flagged = member('flagged', 'Công ty Cần quan tâm', 'NEEDS_ATTENTION', 0.62);
  const watch = member('watch', 'Công ty Theo dõi', 'NORMAL', 0.44);
  const low = member('low', 'Công ty Ổn định', 'NORMAL', 0.12);
  const data = page([flagged, watch, low]);
  if (!data.model) throw new Error('the test page has a model');
  data.model = { ...data.model, calibrated: true, testMetrics: { auc: 0.74, ece: 0.048 } };
  api.engagement.mockResolvedValue(data);

  mountPage();

  const table = within(await screen.findByRole('table'));
  const level = (name: RegExp) => within(table.getByRole('row', { name }));
  expect(level(/Công ty Cần quan tâm/).getByText('Cao')).toHaveClass('text-danger');
  // Threshold 50%: 44% is within ten points below it, 12% is not.
  expect(level(/Công ty Theo dõi/).getByText('Trung bình')).toHaveClass('text-warning');
  expect(level(/Công ty Ổn định/).getByText('Thấp')).toBeVisible();

  await user.click(table.getByRole('button', { name: 'Công ty Cần quan tâm' }));
  const risk = within(within(screen.getByRole('dialog')).getByRole('region', { name: riskTitle }));
  expect(risk.getByText(/Mức trung bình: từ 40% đến dưới ngưỡng/)).toBeVisible();
  expect(risk.getByText(/khoảng 62 hội viên không gia hạn/)).toBeVisible();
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

test('the list has no association-wide refresh and does not refresh by itself', async () => {
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  api.engagement.mockResolvedValue(page([quiet]));

  mountPage();

  await screen.findByRole('table');
  expect(screen.queryByRole('button', { name: 'Làm mới dữ liệu' })).toBeNull();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(api.refreshMemberEngagement).not.toHaveBeenCalled();
  expect(api.engagement).toHaveBeenCalledTimes(1);
});

test('rerunning within 10 minutes still reports the original wait', async () => {
  const user = userEvent.setup();
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  api.engagement.mockResolvedValue(page([quiet]));
  api.evaluateEngagement.mockRejectedValue(
    new AppError({ category: 'rate_limited', status: 429, code: 'ENGAGEMENT_EVALUATION_TOO_SOON' }),
  );
  mountPage();

  await user.click(await screen.findByRole('button', { name: 'Đánh giá lại' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Vừa đánh giá xong. Mỗi lần đánh giá lại cách nhau ít nhất 10 phút.',
  );
  expect(api.engagement).toHaveBeenCalledTimes(1);
});

test('refreshing one member from its detail updates only that member, without the AI', async () => {
  const user = userEvent.setup();
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  const active = member('active', 'Công ty Hoạt động', 'NORMAL', 0.12);
  api.engagement
    .mockResolvedValueOnce(page([quiet, active]))
    .mockResolvedValue(
      page([
        { ...quiet, flag: { ...quiet.flag, probability: 0.3, classification: 'NORMAL' } },
        active,
      ]),
    );
  api.refreshMemberEngagement.mockResolvedValue({ refreshed: true, evaluatedAt: secondRun });
  mountPage();
  await user.click(await screen.findByRole('button', { name: 'Công ty Ít hoạt động' }));
  const detail = within(screen.getByRole('dialog'));

  await user.click(detail.getByRole('button', { name: 'Làm mới dữ liệu' }));

  expect(
    await detail.findByText('Đã làm mới số liệu và phân loại của hội viên này.'),
  ).toBeVisible();
  expect(await detail.findByText('30%')).toBeVisible();
  expect(api.refreshMemberEngagement).toHaveBeenCalledWith(
    'tenant-1',
    'quiet',
    expect.any(AbortSignal),
  );
  expect(api.evaluateEngagement).not.toHaveBeenCalled();
  expect(api.queueNarrative).not.toHaveBeenCalled();
});

test('AI analysis shows the member figures the server refreshed before queuing it', async () => {
  const user = userEvent.setup();
  const quiet = member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.81);
  api.engagement
    .mockResolvedValueOnce(page([quiet]))
    .mockResolvedValue(page([{ ...quiet, flag: { ...quiet.flag, probability: 0.7 } }]));
  api.queueNarrative.mockResolvedValue({
    jobId: '00112233-4455-4677-8899-aabbccddeeff',
    tenantId: 'tenant-1',
    companyId: quiet.companyId,
    status: 'QUEUED',
    requestedAt: firstRun,
    startedAt: null,
    completedAt: null,
    retryAfterSeconds: 60,
    result: null,
    errorCode: null,
  } satisfies EngagementNarrativeJob);
  api.narrativeJob.mockReturnValue(new Promise(() => {}));
  mountPage();
  await user.click(await screen.findByRole('button', { name: 'Công ty Ít hoạt động' }));
  const detail = within(screen.getByRole('dialog'));

  await user.click(detail.getByRole('button', { name: 'AI phân tích' }));

  expect(await detail.findByText('70%')).toBeVisible();
  expect(api.queueNarrative).toHaveBeenCalledTimes(1);
  expect(api.refreshMemberEngagement).not.toHaveBeenCalled();
});

function care(
  items: MemberCareActions['items'],
  unavailable: MemberCareActions['unavailable'] = [],
): MemberCareActions {
  return { companyId: 'quiet', generatedAt: firstRun, items, unavailable };
}

test('the detail lists what to do, why, and links to the event itself', async () => {
  const user = userEvent.setup();
  api.engagement.mockResolvedValue(
    page([member('quiet', 'Công ty Ít hoạt động', 'NEEDS_ATTENTION', 0.45)]),
  );
  api.careActions.mockResolvedValue(
    care([
      {
        code: 'EVENT',
        title: 'Mời tham dự “Hội thảo xuất khẩu”',
        detail: 'Bắt đầu lúc 10:00 26/12/2026; doanh nghiệp chưa đăng ký.',
        targetId: 'event-1',
        dueAt: null,
        because: 'Tham dự 0/2 sự kiện mở cho hội viên trong 30 ngày qua.',
      },
      {
        code: 'TRADE_MATCH',
        title: 'Giới thiệu bài mua “Cần mua bao bì”',
        detail: 'Công ty Minh Phát đang đăng trong hiệp hội, cùng ngành Bao bì.',
        targetId: 'need-1',
        dueAt: null,
        because: null,
      },
    ]),
  );
  mountPage();
  await user.click(await screen.findByRole('button', { name: 'Công ty Ít hoạt động' }));
  const section = within(await screen.findByRole('region', { name: 'Việc nên làm' }));

  expect(await section.findByRole('link', { name: 'Mở sự kiện' })).toHaveAttribute(
    'href',
    '/association/community/events/event-1',
  );
  expect(section.getAllByRole('listitem')).toHaveLength(2);
  expect(section.getByText(/Lý do: Tham dự 0\/2 sự kiện/)).toBeVisible();
  // Business needs have no web page: no dead link.
  expect(section.getAllByRole('link')).toHaveLength(1);
  expect(api.careActions).toHaveBeenCalledWith('tenant-1', 'quiet', expect.any(AbortSignal));
  expect(api.queueNarrative).not.toHaveBeenCalled();
});

test('missing sources and an empty list are said plainly', async () => {
  const user = userEvent.setup();
  api.engagement.mockResolvedValue(page([member('quiet', 'Công ty A', 'NORMAL', 0.2)]));
  api.careActions.mockResolvedValue(care([], ['COMMUNITY']));
  mountPage();
  await user.click(await screen.findByRole('button', { name: 'Công ty A' }));
  const section = within(await screen.findByRole('region', { name: 'Việc nên làm' }));

  expect(await section.findByText(/Chưa tìm được việc cần làm/)).toBeVisible();
  expect(section.getByText(/Chưa đọc được dữ liệu sự kiện, khảo sát và biểu quyết/)).toBeVisible();
});
