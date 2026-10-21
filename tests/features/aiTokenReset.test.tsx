import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { TokenResetControl } from '@/features/aiAdmin/components/TokenResetControl';
import { aiApi, type TokenResetKind } from '@/features/aiAdmin/model/contracts';

afterEach(() => vi.restoreAllMocks());
const result = {
  requestId: 'request',
  tenantId: null,
  periodKind: 'DAILY' as const,
  affectedTenants: 2,
  clearedTokens: 42,
  resetAt: '2026-10-20T00:00:00Z',
  duplicate: false,
};

it.each(['DAILY', 'MONTHLY'] as TokenResetKind[])(
  'confirms the selected %s period for only the selected association',
  async (kind) => {
    const user = userEvent.setup();
    const reset = vi.spyOn(aiApi, 'resetTokens').mockResolvedValue(result);
    const reload = vi.fn();
    render(
      <TokenResetControl
        tenantId="tenant-a"
        tenantName="Hiệp hội A"
        kind={kind}
        onReset={reload}
      />,
    );
    await user.click(
      screen.getByRole('button', {
        name: kind === 'DAILY' ? 'Đặt lại token ngày' : 'Đặt lại token tháng',
      }),
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Áp dụng cho Hiệp hội A.')).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận đặt lại' }));
    expect(reset).toHaveBeenCalledWith('tenant-a', kind, expect.any(String));
    expect(reload).toHaveBeenCalledOnce();
  },
);

it('resets both current periods for all associations, independent of filters or pagination', async () => {
  const user = userEvent.setup();
  const reset = vi.spyOn(aiApi, 'resetTokens').mockResolvedValue(result);
  render(<TokenResetControl onReset={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Đặt lại token tất cả hiệp hội' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText(/không phụ thuộc bộ lọc hay trang đang xem/)).toBeInTheDocument();
  await user.selectOptions(
    within(dialog).getByRole('combobox', { name: 'Chu kỳ cần đặt lại' }),
    'BOTH',
  );
  await user.click(within(dialog).getByRole('button', { name: 'Xác nhận đặt lại' }));
  expect(reset).toHaveBeenCalledWith(undefined, 'BOTH', expect.any(String));
  expect(await screen.findByText(/cho 2 hiệp hội có dữ liệu trong kỳ/)).toBeInTheDocument();
});

it('retries an uncertain reset with the same operation ID and does nothing on cancel', async () => {
  const user = userEvent.setup();
  const reset = vi
    .spyOn(aiApi, 'resetTokens')
    .mockRejectedValueOnce(
      new AppError({ category: 'server', status: 503, code: 'AI_ADMIN_UNAVAILABLE' }),
    )
    .mockResolvedValue(result);
  render(<TokenResetControl tenantId="tenant-a" kind="DAILY" onReset={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Đặt lại token ngày' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
  expect(reset).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Đặt lại token ngày' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận đặt lại' }),
  );
  await screen.findByText('Không thể kết nối dịch vụ AI. Vui lòng thử lại.');
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận đặt lại' }),
  );
  expect(reset.mock.calls[0]).toEqual(reset.mock.calls[1]);
});
