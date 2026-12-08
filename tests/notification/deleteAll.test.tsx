import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi, beforeEach } from 'vitest';
import { DeleteAllNotificationsButton } from '@/features/notification/components/DeleteAllNotificationsButton';
import { notificationsApi } from '@/features/notification/api/notificationsApi';

vi.mock('@/features/notification/api/notificationsApi', () => ({
  notificationsApi: { deleteAll: vi.fn() },
}));
beforeEach(() => vi.mocked(notificationsApi.deleteAll).mockReset());
const before = '2026-12-08T12:00:00Z';

test('cancel never deletes; confirmation deletes the whole inbox through the self API', async () => {
  vi.mocked(notificationsApi.deleteAll).mockResolvedValue({ deleted: 27 });
  const done = vi.fn();
  render(<DeleteAllNotificationsButton before={before} onDeleted={done} onBusyChange={vi.fn()} />);
  fireEvent.click(screen.getByText('Xóa tất cả'));
  fireEvent.click(screen.getByText('Hủy'));
  expect(notificationsApi.deleteAll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Xóa tất cả'));
  fireEvent.click(screen.getByText('Xóa vĩnh viễn'));
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(notificationsApi.deleteAll).toHaveBeenCalledWith(before);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a failed deletion keeps the same cutoff when retrying after new notifications arrive', async () => {
  vi.mocked(notificationsApi.deleteAll)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ deleted: 27 });
  const done = vi.fn();
  const busy = vi.fn();
  const view = render(
    <DeleteAllNotificationsButton before={before} onDeleted={done} onBusyChange={busy} />,
  );
  fireEvent.click(screen.getByText('Xóa tất cả'));
  fireEvent.click(screen.getByText('Xóa vĩnh viễn'));
  await screen.findByRole('alert');
  expect(done).not.toHaveBeenCalled();
  view.rerender(
    <DeleteAllNotificationsButton
      before="2026-12-08T12:05:00Z"
      onDeleted={done}
      onBusyChange={busy}
    />,
  );
  fireEvent.click(screen.getByText('Xóa vĩnh viễn'));
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(vi.mocked(notificationsApi.deleteAll).mock.calls).toEqual([[before], [before]]);
});
