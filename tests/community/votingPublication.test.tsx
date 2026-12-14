import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { votingApi } from '@/features/community/api/votingApi';
import type { VotingDto } from '@/features/community/model/contracts';
import { CommunityAuthorityContext } from '@/features/community/model/scopeContext';
import { VotingDetailPage } from '@/features/community/pages/VotingAdminPages';

const open: VotingDto = {
  votingSessionId: 'ballot',
  tenantId: 'association',
  title: 'Biểu quyết thường niên',
  description: null,
  status: 'OPEN',
  opensAt: '2026-01-01T00:00:00Z',
  closesAt: '2099-01-02T00:00:00Z',
  resultVisibility: 'PUBLISHED_AFTER_CLOSE',
  decisionRule: 'NONE',
  thresholdPercent: null,
  eligibilitySnapshottedAt: '2026-01-01T00:00:00Z',
  closedAt: null,
  publishedAt: null,
  createdByAccountId: 'admin',
  createdAt: '2025-12-31T00:00:00Z',
  options: [],
};
const closedAt = '2026-01-02T00:00:00Z';

function mount(session: VotingDto, canManage = true) {
  vi.spyOn(votingApi, 'get').mockResolvedValue(session);
  vi.spyOn(votingApi, 'results').mockResolvedValue({
    votingSessionId: session.votingSessionId,
    totalEligible: 2,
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

test.each([
  ['PUBLISHED_AFTER_CLOSE', 'Đóng phiên và công bố kết quả', closedAt],
  ['INTERNAL_ONLY', 'Đóng phiên', null],
] as const)(
  'confirms the effect of closing %s and uses only the close endpoint',
  async (resultVisibility, label, publishedAt) => {
    const session = { ...open, resultVisibility };
    const close = vi
      .spyOn(votingApi, 'close')
      .mockResolvedValue({ ...session, status: 'CLOSED', closedAt, publishedAt });
    const publish = vi.spyOn(votingApi, 'publishResults');
    mount(session);
    await userEvent.click(await screen.findByRole('button', { name: label }));
    const dialog = within(screen.getByRole('dialog'));
    expect(close).not.toHaveBeenCalled();
    // Closing before the closing time asks why; voters are told.
    expect(dialog.getByRole('button', { name: label })).toBeDisabled();
    await userEvent.type(dialog.getByLabelText(/Lý do đóng sớm/), 'Đã đủ số phiếu');
    await userEvent.click(dialog.getByRole('button', { name: label }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument(),
    );
    expect(close).toHaveBeenCalledWith(
      open.tenantId,
      open.votingSessionId,
      expect.any(AbortSignal),
      'Đã đủ số phiếu',
    );
    expect(publish).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Công bố kết quả' })).not.toBeInTheDocument();
    expect(
      screen.getByText(publishedAt ? 'Đã công bố lúc' : 'Chỉ hiển thị trong trang quản trị'),
    ).toBeVisible();
  },
);

test('a manager can publish a previously closed session still awaiting publication', async () => {
  const legacy: VotingDto = { ...open, status: 'CLOSED', closedAt };
  const publish = vi
    .spyOn(votingApi, 'publishResults')
    .mockResolvedValue({ ...legacy, publishedAt: closedAt });
  mount(legacy);
  expect(await screen.findByText('Chờ người quản lý công bố')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Công bố kết quả' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Công bố' }),
  );
  expect(await screen.findByText('Đã công bố lúc')).toBeVisible();
  expect(publish).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: 'Công bố kết quả' })).not.toBeInTheDocument();
});

test('read-only staff cannot publish a legacy session', async () => {
  mount({ ...open, status: 'CLOSED', closedAt }, false);
  expect(await screen.findByText('Chờ người quản lý công bố')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Công bố kết quả' })).not.toBeInTheDocument();
});

test('an open detail page shows the worker publication after the deadline', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  try {
    const due = { ...open, closesAt: closedAt };
    mount(due);
    vi.mocked(votingApi.get)
      .mockResolvedValueOnce(due)
      .mockResolvedValue({ ...due, status: 'CLOSED', closedAt, publishedAt: closedAt });
    await screen.findByRole('button', { name: 'Đóng phiên và công bố kết quả' });
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(await screen.findByText('Đã công bố lúc')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Công bố kết quả' })).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});
