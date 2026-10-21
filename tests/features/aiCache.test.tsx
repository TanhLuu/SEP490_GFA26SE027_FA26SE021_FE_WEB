import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CacheManagementPanel } from '@/features/aiAdmin/components/CacheManagementPanel';
import { aiApi } from '@/features/aiAdmin/model/contracts';

afterEach(() => vi.restoreAllMocks());
const status = {
  enabled: true,
  available: true,
  hits: 7,
  misses: 3,
  writes: 4,
  errors: 0,
  processErrors: 0,
  statisticsScope: 'all' as const,
};

it('loads scoped status and requires confirmation before resetting only the selected tenant', async () => {
  const read = vi
    .spyOn(aiApi, 'cacheStatus')
    .mockResolvedValue({ ...status, statisticsScope: 'tenant' });
  const reset = vi
    .spyOn(aiApi, 'resetCache')
    .mockResolvedValue({ cleared: true, tenantId: 'tenant-a', requestId: 'request' });
  render(<CacheManagementPanel tenantId="tenant-a" />);
  await screen.findByText('Redis đang hoạt động.');
  expect(read.mock.calls[0]?.[1]).toBe('tenant-a');
  fireEvent.click(screen.getByRole('button', { name: 'Làm mới cache hiệp hội này' }));
  expect(reset).not.toHaveBeenCalled();
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('Giữ nguyên tài liệu, lịch sử chat và số token đã sử dụng.');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Làm mới cache' }));
  await waitFor(() => expect(reset).toHaveBeenCalledOnce());
  expect(reset.mock.calls[0]?.[0]).toBe('tenant-a');
  expect(reset.mock.calls[0]?.[1]).toMatch(/^[a-f0-9-]{36}$/);
  await screen.findByText('Đã làm mới dữ liệu dùng lại của hiệp hội này.');
});

it('keeps reset disabled during Redis outage and offers status reload', async () => {
  vi.spyOn(aiApi, 'cacheStatus').mockResolvedValue({ ...status, available: false });
  render(<CacheManagementPanel />);
  await screen.findByText(/Redis tạm thời không khả dụng/);
  expect(screen.getByRole('button', { name: 'Làm mới cache tất cả hiệp hội' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Tải lại trạng thái' })).toBeEnabled();
});
