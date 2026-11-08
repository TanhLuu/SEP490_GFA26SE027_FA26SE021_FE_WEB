import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import * as api from '@/core/api';
import { AdminHomePage } from '@/features/platformAdmin/pages/AdminHomePage';

// Approval data has its own feature tests; this check covers the overview's composition and IO.
vi.mock('@/features/platformAdmin/components/PendingApprovalsPanel', () => ({
  PendingApprovalsPanel: () => <section aria-label="Hồ sơ cần xử lý">Hồ sơ cần xử lý</section>,
}));

test('WEB-ADMIN-001 overview retains business navigation without background monitoring requests', async () => {
  vi.useFakeTimers();
  const request = vi.spyOn(api, 'apiRequest').mockRejectedValue(new Error('Unexpected request'));
  try {
    render(
      <MemoryRouter>
        <AdminHomePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Tổng quan nền tảng' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Hồ sơ cần xử lý' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Quản lý hiệp hội/ })).toHaveAttribute(
      'href',
      '/admin/tenants',
    );
    expect(screen.getByRole('link', { name: /Xem doanh nghiệp/ })).toHaveAttribute(
      'href',
      '/admin/companies',
    );
    expect(screen.queryByRole('region', { name: 'Tình trạng hệ thống' })).not.toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(45000);
    });
    expect(request).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
