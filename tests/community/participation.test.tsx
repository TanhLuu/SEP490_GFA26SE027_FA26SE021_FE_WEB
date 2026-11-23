import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { SurveyCard, VotingCard } from '@/features/community/components/ParticipationCards';
import type { SurveySummary, VotingSummary } from '@/features/community/model/contracts';
vi.mock('@/features/community/model/useCommunityClock', () => ({
  useCommunityClock: () => Date.parse('2026-10-29T10:00:00Z'),
}));
const voting: VotingSummary = {
  votingSessionId: 'vote-a',
  title: 'Thông qua kế hoạch',
  status: 'OPEN',
  opensAt: '2026-10-29T09:00:00Z',
  closesAt: '2026-10-29T11:00:00Z',
};
test('WEB-COMMUNITY-001 [N] an open ballot offers the participation link', () => {
  render(
    <MemoryRouter>
      <VotingCard session={voting} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Xem và bỏ phiếu' })).toHaveAttribute(
    'href',
    '/business/community/voting/vote-a',
  );
});
test('WEB-COMMUNITY-002 [B] at closing time an OPEN response is displayed as expired', () => {
  render(
    <MemoryRouter>
      <VotingCard session={{ ...voting, closesAt: '2026-10-29T10:00:00Z' }} />
    </MemoryRouter>,
  );
  expect(screen.getByText('Đã hết thời gian bỏ phiếu')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Xem và bỏ phiếu' })).not.toBeInTheDocument();
});
test('WEB-COMMUNITY-003 [N] an already-voted session offers history', () => {
  render(
    <MemoryRouter>
      <VotingCard session={{ ...voting, hasVoted: true }} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Xem phiên đã tham gia' })).toBeVisible();
});
test('WEB-COMMUNITY-004 [N] completed anonymous survey offers confirmation without a new response action', () => {
  const survey: SurveySummary = {
    surveyId: 'survey-a',
    tenantId: 'tenant-a',
    title: 'Khảo sát nhu cầu',
    status: 'OPEN',
    anonymousResponse: true,
    alreadySubmitted: true,
    opensAt: null,
    closesAt: null,
    createdAt: '2026-10-01T00:00:00Z',
  };
  render(
    <MemoryRouter>
      <SurveyCard survey={survey} />
    </MemoryRouter>,
  );
  expect(screen.getByText('Ẩn danh')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Xem xác nhận' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Trả lời khảo sát' })).not.toBeInTheDocument();
});
