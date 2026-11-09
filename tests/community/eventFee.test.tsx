import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EventForm } from '@/features/community/components/EventForm';

function mount(feeAmount: number | null = null) {
  const submit = vi.fn().mockResolvedValue({});
  render(
    <EventForm
      initial={{
        title: 'Hội nghị',
        startsAt: '2027-01-01T03:00:00Z',
        endsAt: '2027-01-01T05:00:00Z',
        paymentRequired: true,
        feeAmount,
      }}
      submitLabel="Lưu sự kiện"
      errorCopy={{}}
      onSubmit={submit}
      onSuccess={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  return submit;
}

test('WEB-EVENT-001 [N] editing a paid event shows its saved Community fee', () => {
  mount(150000);
  expect(screen.getByRole('textbox', { name: /Phí tham dự/ })).toHaveValue('150000');
});

test('WEB-EVENT-002 [B] invalid event fee prevents saving the event', async () => {
  const submit = mount();
  await userEvent.type(screen.getByRole('textbox', { name: /Phí tham dự/ }), '999');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(screen.getByText(/Phí tham dự phải là số nguyên/)).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
});

test('WEB-EVENT-003 [B] fee of exactly 1000 is saved with the event', async () => {
  const submit = mount();
  await userEvent.type(screen.getByRole('textbox', { name: /Phí tham dự/ }), '1000');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(submit).toHaveBeenCalledWith(
    expect.objectContaining({ paymentRequired: true, feeAmount: 1000 }),
    expect.any(AbortSignal),
  );
});
