import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { InviteForm } from '@/features/membership/components/InviteCompanyDialog';

const api = vi.hoisted(() => ({ companyLookup: vi.fn() }));
vi.mock('@/features/membership/api/membershipApi', () => ({ invitationApi: api }));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-12T03:00:00Z')); // 12/12/2026 10:00 in Vietnam
  api.companyLookup.mockResolvedValue({
    items: [{ companyId: 'c1', displayName: 'Công ty An Phát', relationship: null }],
    page: 1,
    pageSize: 8,
    totalCount: 1,
    totalPages: 1,
  });
});
afterEach(() => vi.useRealTimers());

async function chooseCompany() {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'An Phát' } });
  vi.advanceTimersByTime(400);
  fireEvent.click(await screen.findByRole('button', { name: /Công ty An Phát/ }));
}

test('the deadline defaults to the 30th day and cannot be later', async () => {
  const submit = vi.fn().mockResolvedValue(undefined);
  render(<InviteForm tenantId="t1" pending={false} onCancel={vi.fn()} onSubmit={submit} />);

  const deadline = screen.getByLabelText(/Hạn phản hồi/);
  expect(deadline).toHaveValue('2027-01-11');
  expect(deadline).toHaveAttribute('max', '2027-01-11');
  expect(deadline).toHaveAttribute('min', '2026-12-13');
  expect(screen.queryByText(/không giới hạn/i)).not.toBeInTheDocument();

  await chooseCompany();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi lời mời' }));

  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'c1', expiresAt: '2027-01-11T16:59:59.000Z' }),
      'Công ty An Phát',
    ),
  );
});

test('an earlier day can be chosen, a later one is refused', async () => {
  const submit = vi.fn().mockResolvedValue(undefined);
  render(<InviteForm tenantId="t1" pending={false} onCancel={vi.fn()} onSubmit={submit} />);
  await chooseCompany();

  // A later day fails the field's own limit, so the form is not sent.
  const deadline = screen.getByLabelText<HTMLInputElement>(/Hạn phản hồi/);
  fireEvent.change(deadline, { target: { value: '2027-01-12' } });
  expect(deadline.validity.rangeOverflow).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Gửi lời mời' }));
  expect(submit).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText(/Hạn phản hồi/), { target: { value: '2026-12-20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi lời mời' }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: '2026-12-20T16:59:59.000Z' }),
      'Công ty An Phát',
    ),
  );
});
