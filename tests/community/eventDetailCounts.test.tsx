import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { EventDetailPage } from '@/features/community/pages/EventAdminPages';
import { CommunityAuthorityContext } from '@/features/community/model/scopeContext';
import { COMMUNITY_PERMISSIONS } from '@/features/community/model/permissions';
import type { EventDto } from '@/features/community/model/eventContracts';

const api = vi.hoisted(() => ({ get: vi.fn(), transition: vi.fn() }));
vi.mock('@/features/community/api/eventApi', () => ({ eventApi: api, checkInApi: {} }));

function event(overrides: Partial<EventDto> = {}): EventDto {
  return {
    eventId: 'event-1',
    tenantId: 'tenant-1',
    title: 'Hội nghị',
    description: null,
    visibility: 'MEMBERS_ONLY',
    status: 'OPEN',
    venueName: 'Hội trường',
    addressText: null,
    onlineUrl: null,
    capacity: 80,
    registrationOpensAt: null,
    registrationClosesAt: null,
    startsAt: '2027-01-01T03:00:00Z',
    endsAt: '2027-01-01T05:00:00Z',
    paymentRequired: true,
    feeAmount: 150000,
    createdByAccountId: 'admin',
    createdAt: '2026-11-01T03:00:00Z',
    updatedAt: '2026-11-01T03:00:00Z',
    version: 1,
    schedule: [],
    registeredCount: 35,
    pendingPaymentCount: 2,
    waitlistedCount: 5,
    ...overrides,
  };
}

function mount(manage = false) {
  render(
    <MemoryRouter initialEntries={['/association/community/events/event-1']}>
      <CommunityAuthorityContext.Provider
        value={{
          tenantId: 'tenant-1',
          permissions: [],
          allows: (permission) =>
            permission === COMMUNITY_PERMISSIONS.eventRead ||
            (manage && permission === COMMUNITY_PERMISSIONS.eventManage),
        }}
      >
        <Routes>
          <Route path="/association/community/events/:eventId" element={<EventDetailPage />} />
        </Routes>
      </CommunityAuthorityContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue(event());
});

test('event detail separates confirmed registrations, payment holds and waitlist', async () => {
  mount();
  const facts = await screen.findByRole('complementary', { name: 'Thông tin sự kiện' });
  expect(within(facts).getByRole('link', { name: '35 / 80 chỗ' })).toHaveAttribute(
    'href',
    '/association/community/events/event-1/attendees',
  );
  expect(within(facts).getByText('Giữ chỗ chờ thanh toán')).toBeVisible();
  expect(within(facts).getByText('2')).toBeVisible();
  expect(within(facts).getByText('Danh sách chờ')).toBeVisible();
  expect(within(facts).getByText('5')).toBeVisible();
});

test('free event without a saved capacity hides empty queues and payment holds', async () => {
  api.get.mockResolvedValue(
    event({
      capacity: null,
      paymentRequired: false,
      registeredCount: 0,
      pendingPaymentCount: 0,
      waitlistedCount: 0,
    }),
  );
  mount();
  const facts = await screen.findByRole('complementary', { name: 'Thông tin sự kiện' });
  expect(within(facts).getByText('Chưa đặt')).toBeVisible();
  expect(within(facts).getByRole('link', { name: '0 người' })).toBeVisible();
  expect(within(facts).queryByText('Giữ chỗ chờ thanh toán')).not.toBeInTheDocument();
  expect(within(facts).queryByText('Danh sách chờ')).not.toBeInTheDocument();
});

test('draft counts stay plain text and unavailable counts are not treated as zero', async () => {
  api.get.mockResolvedValue(
    event({
      status: 'DRAFT',
      registeredCount: null,
      pendingPaymentCount: null,
      waitlistedCount: null,
    }),
  );
  mount();
  const facts = await screen.findByRole('complementary', { name: 'Thông tin sự kiện' });
  expect(within(facts).getByText('Đã xác nhận')).toBeVisible();
  expect(within(facts).queryByRole('link')).not.toBeInTheDocument();
  expect(within(facts).queryByText('0 / 80 chỗ')).not.toBeInTheDocument();
});

test('lifecycle success reloads detail counts rather than replacing them with a command response', async () => {
  mount(true);
  await screen.findByRole('link', { name: '35 / 80 chỗ' });
  api.transition.mockResolvedValue(
    event({
      status: 'CLOSED',
      version: 2,
      registeredCount: null,
      pendingPaymentCount: null,
      waitlistedCount: null,
    }),
  );
  api.get.mockResolvedValue(
    event({ status: 'CLOSED', version: 2, registeredCount: 36, pendingPaymentCount: 1 }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Đóng đăng ký' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng đăng ký' }));
  await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('link', { name: '36 / 80 chỗ' })).toBeVisible();
  expect(api.transition).toHaveBeenCalledWith(
    'tenant-1',
    'event-1',
    'close',
    1,
    expect.any(AbortSignal),
    undefined,
  );
});
