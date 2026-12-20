import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { votingApi } from '@/features/community/api/votingApi';
import type { VotingDto, VotingSummary } from '@/features/community/model/contracts';
import { CommunityAuthorityContext } from '@/features/community/model/scopeContext';
import { VotingDetailPage, VotingListPage } from '@/features/community/pages/VotingAdminPages';

const preparing: VotingDto = {
  votingSessionId: 'ballot',
  tenantId: 'association',
  title: 'Biểu quyết thường niên',
  description: null,
  status: 'OPEN',
  phase: 'PREPARING',
  opensAt: '2026-01-01T00:00:00Z',
  closesAt: '2099-01-02T00:00:00Z',
  resultVisibility: 'INTERNAL_ONLY',
  decisionRule: 'NONE',
  thresholdPercent: null,
  eligibilitySnapshottedAt: null,
  eligibilitySnapshotFailures: 3,
  eligibilitySnapshotFailedAt: '2026-01-01T00:01:00Z',
  eligibilitySnapshotError: 'MEMBERSHIP_DIRECTORY_UNAVAILABLE',
  closedAt: null,
  publishedAt: null,
  createdByAccountId: 'admin',
  createdAt: '2025-12-31T00:00:00Z',
  options: [],
};
const voting: VotingDto = {
  ...preparing,
  phase: 'VOTING',
  eligibilitySnapshottedAt: '2026-01-01T00:02:00Z',
};

function mount(session: VotingDto, canManage = true) {
  vi.spyOn(votingApi, 'get').mockResolvedValue(session);
  vi.spyOn(votingApi, 'results').mockResolvedValue({
    votingSessionId: session.votingSessionId,
    totalEligible: 0,
    totalVotesCast: 0,
    turnoutPercentage: 0,
    options: [],
    decision: null,
  });
  render(
    <CommunityAuthorityContext.Provider
      value={{ tenantId: session.tenantId, permissions: [], allows: () => canManage }}
    >
      <MemoryRouter initialEntries={['/voting/ballot']}>
        <Routes>
          <Route path="/voting/:sessionId" element={<VotingDetailPage />} />
        </Routes>
      </MemoryRouter>
    </CommunityAuthorityContext.Provider>,
  );
}

test('a started session without a voter list explains why and lets a manager take it now', async () => {
  const take = vi.spyOn(votingApi, 'takeVoterList').mockResolvedValue(voting);
  mount(preparing);

  expect(await screen.findByText('Chưa chốt được danh sách cử tri')).toBeVisible();
  expect(screen.getAllByText('Đang chốt danh sách').length).toBeGreaterThan(0);
  expect(screen.getByText(/Đã thử không thành công 3 lần/)).toHaveTextContent(
    'Dịch vụ hội viên tạm thời không phản hồi.',
  );
  // Nobody can vote yet, so there is nothing to close.
  expect(screen.queryByRole('button', { name: 'Đóng phiên' })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Chốt ngay' }));

  expect(take).toHaveBeenCalledWith('association', 'ballot', expect.any(AbortSignal));
  expect(await screen.findByRole('button', { name: 'Đóng phiên' })).toBeVisible();
  expect(screen.queryByText('Chưa chốt được danh sách cử tri')).not.toBeInTheDocument();
  expect(screen.getAllByText('Đang bỏ phiếu').length).toBeGreaterThan(0);
});

test('read-only staff see the notice without the take-now button', async () => {
  mount(preparing, false);
  expect(await screen.findByText('Chưa chốt được danh sách cử tri')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Chốt ngay' })).not.toBeInTheDocument();
});

test('a take-now failure is shown with its reason', async () => {
  vi.spyOn(votingApi, 'takeVoterList').mockRejectedValue(
    new AppError({ category: 'conflict', status: 409, code: 'VOTING_VOTER_LIST_NOT_DUE' }),
  );
  mount(preparing);
  await userEvent.click(await screen.findByRole('button', { name: 'Chốt ngay' }));
  expect(await screen.findByText(/Chỉ chốt được danh sách cử tri khi phiên đang mở/)).toBeVisible();
});

test('a scheduled session says when the list is taken and reloads once the start passes', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  try {
    const scheduled: VotingDto = {
      ...preparing,
      phase: 'SCHEDULED',
      eligibilitySnapshotFailures: 0,
    };
    mount(scheduled);
    vi.mocked(votingApi.get).mockResolvedValueOnce(scheduled).mockResolvedValue(voting);
    expect(await screen.findByText('Chờ đến giờ bắt đầu')).toBeVisible();
    expect(screen.getByText(/sẽ được chốt lúc/)).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(await screen.findByRole('button', { name: 'Đóng phiên' })).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

test('results and participants stay hidden until the voter list is taken, then load by themselves', async () => {
  vi.spyOn(votingApi, 'takeVoterList').mockResolvedValue(voting);
  mount(preparing);
  expect(await screen.findByText('Chưa chốt được danh sách cử tri')).toBeVisible();
  expect(screen.queryByText('Kết quả tổng hợp')).not.toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'Người tham gia' })).not.toBeInTheDocument();
  expect(votingApi.results).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button', { name: 'Chốt ngay' }));

  expect(await screen.findByText('Kết quả tổng hợp')).toBeVisible();
  expect(votingApi.results).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('tab', { name: 'Người tham gia' })).toBeVisible();
});

const past = '2026-01-01T06:00:00Z';

test('past the closing time a session still open reads as over, without close or take-now', async () => {
  mount({ ...voting, closesAt: past });
  expect(await screen.findByText(/Hệ thống không nhận thêm phiếu/)).toBeVisible();
  expect(screen.getAllByText('Đã hết thời gian bỏ phiếu').length).toBeGreaterThan(1);
  expect(screen.queryByText('Đang bỏ phiếu')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Đóng phiên' })).not.toBeInTheDocument();
});

test('past the closing time without a voter list it says the session will be cancelled', async () => {
  mount({ ...preparing, closesAt: past });
  expect(await screen.findByText('Đã hết giờ mà chưa chốt được danh sách cử tri')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Chốt ngay' })).not.toBeInTheDocument();
});

test('a package without voting explains why the list waits and offers no take-now', async () => {
  mount({ ...preparing, eligibilitySnapshotError: 'VOTING_DISABLED' });
  expect(
    await screen.findByText(/Gói dịch vụ của hiệp hội hiện không còn tính năng biểu quyết/),
  ).toBeVisible();
  expect(screen.getByText(/bạn có thể hủy phiên/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Chốt ngay' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Hủy phiên' })).toBeVisible();
});

function mountList(items: VotingSummary[]) {
  const list = vi
    .spyOn(votingApi, 'list')
    .mockResolvedValue({ items, totalCount: items.length, page: 1, pageSize: 20 });
  render(
    <CommunityAuthorityContext.Provider
      value={{ tenantId: 'association', permissions: [], allows: () => true }}
    >
      <MemoryRouter>
        <VotingListPage />
      </MemoryRouter>
    </CommunityAuthorityContext.Provider>,
  );
  return list;
}

const row = (summary: Partial<VotingSummary>): VotingSummary => ({
  votingSessionId: 'ballot',
  title: 'Biểu quyết thường niên',
  status: 'OPEN',
  opensAt: '2026-01-01T00:00:00Z',
  closesAt: '2099-01-02T00:00:00Z',
  phase: 'VOTING',
  ...summary,
});

test('the list reloads once a listed session is due to move on, and not otherwise', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  try {
    const list = mountList([row({ phase: 'SCHEDULED' })]);
    expect(await screen.findByText('Chưa đến giờ mở')).toBeVisible();
    list.mockResolvedValue({ items: [row({})], totalCount: 1, page: 1, pageSize: 20 });
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(await screen.findByText('Đang bỏ phiếu')).toBeVisible();
    const calls = list.mock.calls.length;
    // Nothing is due any more: no further reloads.
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(list.mock.calls.length).toBe(calls);
  } finally {
    vi.useRealTimers();
  }
});

test('the list shows a session past its closing time as over', async () => {
  mountList([row({ closesAt: past })]);
  expect(await screen.findByText('Đã hết thời gian bỏ phiếu')).toBeVisible();
});
