import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { EventFeePanel } from '@/features/community/components/EventFee';
const mocks = vi.hoisted(() => ({ active: vi.fn(), setFee: vi.fn() }));
vi.mock('@/features/community/api/eventFeeApi', () => ({
  eventFeeAdminApi: { activeRule: mocks.active, setFee: mocks.setFee },
  eventFeePaymentApi: {},
}));
beforeEach(() => {
  mocks.active.mockResolvedValue(null);
  mocks.setFee.mockResolvedValue({});
});
function mount(canManage = true) {
  render(<EventFeePanel tenantId="tenant-a" eventId="event-a" canManage={canManage} />);
}
test('WEB-EVENT-001 [N] staff without manage permission sees fee state without edit controls', async () => {
  mount(false);
  expect(await screen.findByText(/Chưa có phí tham dự/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Đặt phí' })).not.toBeInTheDocument();
});
test('WEB-EVENT-002 [B] event fee below 1000 is rejected without saving', async () => {
  mount();
  await screen.findByText(/Chưa có phí tham dự/);
  await userEvent.type(screen.getByLabelText('Phí tham dự (VND)'), '999');
  await userEvent.click(screen.getByRole('button', { name: 'Đặt phí' }));
  expect(screen.getByText(/Phí tham dự phải là số nguyên/)).toBeVisible();
  expect(mocks.setFee).not.toHaveBeenCalled();
});
test('WEB-EVENT-003 [B] fee of exactly 1000 saves for the selected event', async () => {
  mount();
  await screen.findByText(/Chưa có phí tham dự/);
  await userEvent.type(screen.getByLabelText('Phí tham dự (VND)'), '1000');
  await userEvent.click(screen.getByRole('button', { name: 'Đặt phí' }));
  expect(await screen.findByText('Đã lưu phí tham dự.')).toBeVisible();
  expect(mocks.setFee).toHaveBeenCalledWith('tenant-a', 'event-a', 1000, null);
});
