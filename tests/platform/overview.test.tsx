import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import * as api from '@/core/api';
import { AdminHomePage } from '@/features/platformAdmin/pages/AdminHomePage';

vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({ account: { id: 'sa-1', displayName: 'SA' } }),
}));

test('WEB-ADMIN-001 overview loads its queues once and never polls in the background', async () => {
  vi.useFakeTimers();
  const request = vi.spyOn(api, 'apiRequest').mockRejectedValue(new Error('Unavailable'));
  try {
    render(
      <MemoryRouter>
        <AdminHomePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Tổng quan nền tảng' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Cần xử lý' })).toBeVisible();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const loaded = request.mock.calls.length;
    expect(loaded).toBeGreaterThan(0);
    // Unreadable sources are left out: no tile, no system health box.
    expect(screen.queryByRole('region', { name: 'Tình trạng hệ thống' })).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45000);
    });
    expect(request).toHaveBeenCalledTimes(loaded);
  } finally {
    vi.useRealTimers();
  }
});
