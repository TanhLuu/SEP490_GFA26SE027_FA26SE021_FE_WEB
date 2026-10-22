import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  notificationPath: (path: string) => `/notification${path}`,
}));
vi.mock('@/core/realtime', () => ({ HUBS: { notifications: 'n' }, useHubEvent: () => false }));
import { NotificationBell } from '@/features/notification';
import { notificationTarget } from '@/features/notification/model/notifications';
import { NotificationsPage } from '@/features/notification/pages/NotificationsPage';

afterEach(() => mock.request.mockReset());

const item = (id: string, readAt: string | null, objectType = 'MEMBERSHIP') => ({
  notificationId: id,
  topicCode: 'MEMBERSHIP_ACTIVATED',
  tenantId: 't',
  title: `Title ${id}`,
  body: `Body ${id}`,
  objectType,
  objectId: `obj-${id}`,
  createdAt: '2026-10-01T03:00:00Z',
  readAt,
});
const page = (items: ReturnType<typeof item>[], unreadCount: number) => ({
  items,
  page: 1,
  pageSize: 20,
  total: items.length,
  unreadCount,
});

it('links only Business Owner objects to their pages', () => {
  expect(notificationTarget('/business', { objectType: 'MEMBERSHIP', objectId: 'm 1' })).toBe(
    '/business/memberships/m%201',
  );
  expect(
    notificationTarget('/business', { objectType: 'MEMBERSHIP_APPLICATION', objectId: 'a' }),
  ).toBe('/business/membership-applications/a');
  expect(notificationTarget('/business', { objectType: 'EVENT', objectId: 'e' })).toBe(
    '/business/community/events/e',
  );
  expect(notificationTarget('/association', { objectType: 'EVENT', objectId: 'e' })).toBeNull();
  expect(notificationTarget('/association', { objectType: 'MEMBERSHIP', objectId: 'm' })).toBe(
    '/association/memberships/m',
  );
  expect(notificationTarget('/business', { objectType: 'OTHER', objectId: 'x' })).toBeNull();
});

it('lists the inbox, marks one read and reloads, and marks all read', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce(page([item('1', null), item('2', '2026-10-02T00:00:00Z')], 1))
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(page([item('1', '2026-10-03T00:00:00Z'), item('3', null)], 1))
    .mockResolvedValueOnce({ updated: 1 })
    .mockResolvedValueOnce(page([item('1', 'x'), item('3', 'x')], 0));
  render(
    <MemoryRouter initialEntries={['/business/inbox']}>
      <NotificationsPage />
    </MemoryRouter>,
  );
  await screen.findByText('Title 1');
  expect(mock.request.mock.calls[0]?.[0]).toBe('/notification/api/notifications/me');
  expect(screen.getAllByRole('link', { name: 'Xem chi tiết' })[0]).toHaveAttribute(
    'href',
    '/business/memberships/obj-1',
  );
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
  await screen.findByText('Title 3');
  expect(mock.request.mock.calls[1]?.[0]).toBe('/notification/api/notifications/me/1/read');
  expect(mock.request.mock.calls[1]?.[1].method).toBe('POST');
  await user.click(screen.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' })).toBeDisabled(),
  );
  expect(mock.request.mock.calls[3]?.[0]).toBe('/notification/api/notifications/me/read-all');
});

it('keeps the inbox visible and reports a failed read update', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce(page([item('1', null)], 1))
    .mockRejectedValueOnce(new Error('unavailable'));
  render(
    <MemoryRouter initialEntries={['/admin/inbox']}>
      <NotificationsPage />
    </MemoryRouter>,
  );
  await screen.findByText('Title 1');
  expect(screen.queryByRole('link', { name: 'Xem chi tiết' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
  await screen.findByRole('alert');
  expect(screen.getByText('Title 1')).toBeInTheDocument();
});

it('announces the unread count on the header bell', () => {
  render(
    <MemoryRouter>
      <NotificationBell to="/business/inbox" count={120} />
    </MemoryRouter>,
  );
  const bell = screen.getByRole('button', { name: 'Thông báo, 120 chưa đọc' });
  expect(bell).toHaveAttribute('aria-expanded', 'false');
  expect(bell).toHaveTextContent('99+');
});

it('loads the bell on user interaction and replaces an in-flight request when filtering', async () => {
  const user = userEvent.setup();
  mock.request.mockResolvedValue(page([item('bell', null)], 1));
  render(
    <MemoryRouter>
      <NotificationBell />
    </MemoryRouter>,
  );
  expect(mock.request).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Thông báo' }));
  await screen.findByText('Title bell');
  const firstSignal = mock.request.mock.calls[0]?.[1]?.signal as AbortSignal | undefined;
  expect(firstSignal).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Chưa đọc' }));
  await waitFor(() =>
    expect(mock.request).toHaveBeenLastCalledWith(
      '/notification/api/notifications/me',
      expect.objectContaining({ query: { page: 1, pageSize: 10, unreadOnly: 'true' } }),
    ),
  );
  expect(firstSignal?.aborted).toBe(true);
});

it('survey notification keeps the association scope in its link', () => {
  expect(
    notificationTarget('/business', {
      objectType: 'SURVEY',
      objectId: 'survey-1',
      tenantId: 'tenant-2',
    }),
  ).toBe('/business/community/surveys/survey-1?tenantId=tenant-2');
  expect(
    notificationTarget('/association', { objectType: 'SURVEY', objectId: 'survey-1' }),
  ).toBeNull();
});
