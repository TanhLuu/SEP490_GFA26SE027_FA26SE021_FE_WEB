import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { NotificationsPage } from '@/features/notification/pages/NotificationsPage';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  notificationPath: (path: string) => `/notification${path}`,
}));
vi.mock('@/core/realtime', () => ({ HUBS: { notifications: 'n' }, useHubEvent: () => false }));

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
