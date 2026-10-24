import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { EngagementPage } from '@/features/insights/pages/EngagementPage';
import { AdminEngagementPage } from '@/features/insights/pages/AdminEngagementPage';
import { insightsApi } from '@/features/insights/api/insightsApi';
import type {
  EngagementDashboardPage,
  EngagementDashboardRow,
  MemberAssessment,
  MemberAssessmentFacts,
} from '@/features/insights/model/contracts';
import { AppError } from '@/core/errors';
const tenant = '22222222-2222-4222-8222-222222222222',
  company = '33333333-3333-4333-8333-333333333333';
vi.mock('@/features/community/model/scopeContext', () => ({
  useCommunityAuthority: () => ({ tenantId: '22222222-2222-4222-8222-222222222222' }),
}));
vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({ account: { id: '11111111-1111-4111-8111-111111111111' } }),
}));
const codes = [
  'EVENTS_ATTENDED',
  'COMMUNITY_PARTICIPATIONS',
  'B2B_POSTS_PUBLISHED',
  'B2B_CONNECTIONS_MADE',
];
function facts(): MemberAssessmentFacts {
  return {
    tenantId: tenant,
    companyId: company,
    membershipId: '44444444-4444-4444-8444-444444444444',
    companyName: 'Công ty A',
    industries: ['Logistics'],
    windowStart: '2026-09-24T08:00:00Z',
    windowEnd: '2026-10-24T08:00:00Z',
    membershipEndsAt: '2026-11-01T00:00:00Z',
    alreadyRenewed: false,
    activeSellPosts: 0,
    financialRead: false,
    overdueInvoices: null,
    oldestDueAt: null,
    activities: codes.map((code) => ({ code, count: 0, opportunities: null, available: true })),
  };
}
const observation = 'Chưa ghi nhận lượt tham dự sự kiện trong kỳ.';
const suggestion = 'Nên liên hệ doanh nghiệp để tìm hiểu nhu cầu tham gia.';
function assessment(): MemberAssessment {
  return {
    observations: [observation],
    suggestedActions: [suggestion],
  };
}
function data(changes: Partial<EngagementDashboardRow> = {}): EngagementDashboardPage {
  return {
    page: 1,
    size: 20,
    total: 1,
    evaluatedAt: '2026-10-24T08:00:00Z',
    items: [
      {
        companyId: company,
        membershipId: facts().membershipId,
        companyName: 'Công ty A',
        industries: ['Logistics'],
        analyzedAt: '2026-10-24T08:00:00Z',
        observations: assessment().observations,
        analysisVersion: 'snapshot-support-v2',
        recommendation: {
          analysisId: '77777777-7777-4777-8777-777777777777',
          engagementLevel: 'UNKNOWN',
          rationaleText: assessment().suggestedActions.join('\n'),
          duplicate: true,
          source: 'AI',
          assessment: assessment(),
          facts: facts(),
        },
        canExplain: true,
        assessment: assessment(),
        facts: facts(),
        ...changes,
      },
    ],
  };
}
function open() {
  return render(
    <MemoryRouter>
      <EngagementPage />
    </MemoryRouter>,
  );
}
it('renders exactly two support columns with member identity and no scores or risk classifications', async () => {
  vi.spyOn(insightsApi, 'engagement').mockResolvedValue(data());
  const ai = vi.spyOn(insightsApi, 'queueNarrative');
  open();
  const table = await screen.findByRole('table');
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((node) => node.textContent),
  ).toEqual(['Tình hình tham gia được ghi nhận', 'Gợi ý chăm sóc hội viên']);
  expect(within(table).getByRole('link', { name: 'Công ty A' })).toBeInTheDocument();
  expect(within(table).getByText(observation)).toBeInTheDocument();
  expect(within(table).getByText(suggestion)).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Nguy cơ thấp|Nguy cơ trung bình|Nguy cơ cao|\/100/),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tính lại' })).not.toBeInTheDocument();
  expect(ai).not.toHaveBeenCalled();
});
it('does not substitute legacy scores or invent observations before a support analysis exists', async () => {
  vi.spyOn(insightsApi, 'engagement').mockResolvedValue(
    data({
      assessment: null,
      facts: null,
      recommendation: null,
      observations: [],
      analyzedAt: null,
    }),
  );
  open();
  await screen.findByRole('table');
  expect(screen.getByText(/Chưa có bản tổng hợp AI/)).toBeInTheDocument();
  expect(screen.getByText('Chưa có gợi ý hỗ trợ.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'AI phân tích' })).toBeEnabled();
  expect(screen.queryByText(/0\/100|Nguy cơ/)).not.toBeInTheDocument();
});
it('shows load errors without fabricated data', async () => {
  vi.spyOn(insightsApi, 'engagement').mockRejectedValue(
    new AppError({ category: 'server', status: 503 }),
  );
  open();
  await screen.findByRole('button', { name: 'Thử lại' });
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByText('Công ty A')).not.toBeInTheDocument();
});
it('paginates the roster without a score or risk filter', async () => {
  const load = vi.spyOn(insightsApi, 'engagement').mockResolvedValue({ ...data(), total: 21 });
  open();
  await screen.findByRole('table');
  const next = screen.getByRole('button', { name: 'Trang sau' });
  fireEvent.click(next);
  await waitFor(() =>
    expect(load).toHaveBeenLastCalledWith(tenant, { page: 2, size: 20 }, expect.any(AbortSignal)),
  );
});
it('uses only the AI analysis action and refreshes the entire model result together', async () => {
  const load = vi.spyOn(insightsApi, 'engagement').mockResolvedValue(data());
  const ai = vi.spyOn(insightsApi, 'queueNarrative').mockResolvedValue({
    jobId: '55555555-5555-4555-8555-555555555555',
    tenantId: tenant,
    companyId: company,
    status: 'SUCCEEDED',
    requestedAt: '2026-10-24T08:00:00Z',
    startedAt: null,
    completedAt: '2026-10-24T08:00:01Z',
    retryAfterSeconds: 0,
    errorCode: null,
    result: {
      analysisId: '66666666-6666-4666-8666-666666666666',
      engagementLevel: 'UNKNOWN',
      rationaleText: assessment().suggestedActions.join('\n'),
      duplicate: false,
      source: 'AI',
      assessment: assessment(),
      facts: facts(),
    },
  });
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'AI phân tích' }));
  await screen.findByText(suggestion);
  expect(ai).toHaveBeenCalledExactlyOnceWith(
    tenant,
    company,
    expect.any(String),
    expect.any(AbortSignal),
  );
  await waitFor(() => expect(load.mock.calls.length).toBeGreaterThan(1));
  expect(screen.queryByRole('button', { name: 'Tính lại' })).not.toBeInTheDocument();
});
it('SA sees AI management instead of editable score weights', () => {
  render(
    <MemoryRouter>
      <AdminEngagementPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Mở quản lý AI' })).toHaveAttribute(
    'href',
    '/admin/ai/providers',
  );
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Lưu/ })).not.toBeInTheDocument();
});
