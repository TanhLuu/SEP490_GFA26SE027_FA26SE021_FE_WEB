import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ venueCode: vi.fn(), toDataURL: vi.fn() }));
vi.mock('@/features/event/api/eventApi', () => ({ checkInApi: { venueCode: mock.venueCode } }));
vi.mock('qrcode', () => ({ default: { toDataURL: mock.toDataURL } }));
import { VenueQrPanel } from '@/features/event/components/VenueQrPanel';

afterEach(() => {
  mock.venueCode.mockReset();
  mock.toDataURL.mockReset();
});

it('fetches the venue code only when shown, renders it locally and re-reads it each window', async () => {
  const user = userEvent.setup();
  mock.venueCode
    .mockResolvedValueOnce({ code: 'cevq1.a', expiresAt: 'x', refreshAfterSeconds: 1 })
    .mockResolvedValue({ code: 'cevq1.b', expiresAt: 'x', refreshAfterSeconds: 30 });
  mock.toDataURL.mockImplementation((code: string) => Promise.resolve(`data:image/png;${code}`));
  render(<VenueQrPanel tenantId="t" eventId="e" />);
  expect(mock.venueCode).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Hiện mã QR điểm danh' }));
  const image = await screen.findByRole('img', { name: /Mã QR điểm danh/ });
  expect(image).toHaveAttribute('src', 'data:image/png;cevq1.a');
  expect(mock.venueCode.mock.calls[0]?.slice(0, 2)).toEqual(['t', 'e']);
  await waitFor(() => expect(image).toHaveAttribute('src', 'data:image/png;cevq1.b'), {
    timeout: 3000,
  });
  await user.click(screen.getByRole('button', { name: 'Ẩn mã' }));
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

it('explains why the code cannot be shown', async () => {
  const user = userEvent.setup();
  const { AppError } = await import('@/core/errors');
  mock.venueCode.mockRejectedValue(new AppError({ category: 'conflict', status: 409 }));
  render(<VenueQrPanel tenantId="t" eventId="e" />);
  await user.click(screen.getByRole('button', { name: 'Hiện mã QR điểm danh' }));
  await screen.findByText(/sự kiện chưa công bố, đã kết thúc/);
});
