import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { MeetingDetailPage } from '@/features/networking/pages/owner/MeetingPages';

const mock = vi.hoisted(() => ({
  meeting: vi.fn(),
  history: vi.fn(),
  reschedule: vi.fn(),
  respond: vi.fn(),
}));
vi.mock('@/core/auth', () => ({ useAuth: () => ({ account: { id: 'my-account' } }) }));
vi.mock('@/features/networking/model/ownerScope', () => ({
  useOwnerScope: () => ({ companyId: 'my-company' }),
  describeB2B: () => 'Error',
}));
vi.mock('@/features/networking/api/b2bApi', () => ({
  b2bOwnerApi: {
    meeting: mock.meeting,
    meetingHistory: mock.history,
    rescheduleMeeting: mock.reschedule,
    respondMeeting: mock.respond,
  },
}));

const future = (hours: number) => new Date(Date.now() + hours * 3600000).toISOString();
function detail(pending = false) {
  return {
    meeting: {
      meetingId: 'meeting',
      connectionId: 'connection',
      title: 'Partner appointment',
      meetingType: 'ONLINE',
      meetingUrl: 'https://meeting.test',
      startsAt: future(2),
      endsAt: future(3),
      status: pending ? 'PROPOSED' : 'CONFIRMED',
      version: 4,
      createdByAccountId: 'partner-account',
      createdAt: new Date().toISOString(),
    },
    participants: [
      {
        meetingParticipantId: 'mine',
        companyId: 'my-company',
        accountId: 'my-account',
        responseStatus: pending ? 'PENDING' : 'ACCEPTED',
      },
      {
        meetingParticipantId: 'partner',
        companyId: 'partner-company',
        accountId: 'partner-account',
        responseStatus: 'ACCEPTED',
      },
    ],
  };
}
function open() {
  const router = createMemoryRouter([{ path: '/:meetingId', element: <MeetingDetailPage /> }], {
    initialEntries: ['/meeting'],
  });
  render(<RouterProvider router={router} />);
}
beforeEach(() => {
  vi.clearAllMocks();
  mock.history.mockResolvedValue({ items: [] });
});

it('the invited partner can reschedule and waits for the opposite side to confirm', async () => {
  let current = detail();
  mock.meeting.mockImplementation(async () => current);
  mock.reschedule.mockImplementation(async () => {
    current = {
      ...current,
      meeting: { ...current.meeting, status: 'PROPOSED', version: 5 },
      participants: current.participants.map((p) => ({
        ...p,
        responseStatus: p.accountId === 'my-account' ? 'ACCEPTED' : 'PENDING',
      })),
    };
    return current.meeting;
  });
  open();
  const button = await screen.findByRole('button', { name: 'Đổi thời gian' });
  fireEvent.click(button);
  await waitFor(() => expect(mock.reschedule).toHaveBeenCalledOnce());
  expect(mock.reschedule.mock.calls[0]?.[2]).toMatchObject({ expectedVersion: 4 });
  await screen.findByText('Đề xuất');
  expect(screen.queryByRole('button', { name: 'Đồng ý tham gia' })).not.toBeInTheDocument();
  expect(screen.getByText('Chờ phản hồi')).toBeInTheDocument();
});

it('the other side must explicitly accept the proposed new schedule', async () => {
  let current = detail(true);
  mock.meeting.mockImplementation(async () => current);
  mock.respond.mockImplementation(async () => {
    current = { ...current, meeting: { ...current.meeting, status: 'CONFIRMED', version: 5 } };
    return current.meeting;
  });
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Đồng ý tham gia' }));
  await screen.findByText('Đã xác nhận');
  expect(mock.respond).toHaveBeenCalledWith('my-company', 'meeting', true, expect.any(AbortSignal));
});
