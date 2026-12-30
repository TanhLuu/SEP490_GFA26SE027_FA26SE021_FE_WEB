import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { notificationTarget } from '@/features/notification/model/notifications';
import { EventForm } from '@/features/community/components/EventForm';

function mount(feeAmount: number | null = null, capacity: number | null = 50) {
  const submit = vi.fn().mockResolvedValue({});
  render(
    <EventForm
      initial={{
        title: 'Hội nghị',
        startsAt: '2027-01-01T03:00:00Z',
        endsAt: '2027-01-01T05:00:00Z',
        paymentRequired: true,
        feeAmount,
        capacity,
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

test('WEB-EVENT-009 [A] an event cannot be saved without a number of seats', async () => {
  const submit = mount(150000, null);
  const seats = screen.getByRole('textbox', { name: /Sức chứa/ });
  await userEvent.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(screen.getByText('Vui lòng nhập sức chứa.')).toBeVisible();
  await userEvent.type(seats, '0');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(screen.getByText('Sức chứa phải là số nguyên dương.')).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
  await userEvent.clear(seats);
  await userEvent.type(seats, '80');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(submit).toHaveBeenCalledWith(
    expect.objectContaining({ capacity: 80 }),
    expect.any(AbortSignal),
  );
});

test('Editing a closed event preserves the original instants including fractions of a second', async () => {
  const submit = vi.fn().mockResolvedValue({});
  const times = {
    startsAt: '2027-01-01T03:00:42.123Z',
    endsAt: '2027-01-01T05:00:01Z',
    registrationOpensAt: '2026-12-01T01:00:31Z',
    registrationClosesAt: '2027-01-01T02:00:45Z',
  };
  render(
    <EventForm
      initial={{ title: 'Hội nghị', capacity: 50, ...times }}
      lockTimes
      lockRegistrationTimes
      submitLabel="Lưu sự kiện"
      errorCopy={{}}
      onSubmit={submit}
      onSuccess={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(submit.mock.calls[0]?.[0]).toMatchObject(times);
});

test('A voting notification opens the association session only in the association area', () => {
  const notice = { objectType: 'VOTING_SESSION', objectId: 'vote-1' };
  expect(notificationTarget('/association', notice)).toBe('/association/community/voting/vote-1');
  expect(notificationTarget('/admin', notice)).toBeNull();
});

test('online drafts persist the selected format without a link', async () => {
  const submit = mount(150000);
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: 'Trực tuyến' }));
  expect(screen.queryByLabelText(/Tên địa điểm/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(submit.mock.calls[0]?.[0]).toMatchObject({
    eventFormat: 'ONLINE',
    venueName: null,
    addressText: null,
    onlineUrl: null,
  });
});

test('switching formats confirms before dropping entered data and refuses HTTP links', async () => {
  const submit = mount(150000);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Tên địa điểm/), 'Hall');
  await user.click(screen.getByRole('radio', { name: 'Trực tuyến' }));
  await user.click(screen.getByRole('button', { name: 'Đổi hình thức' }));
  expect(submit).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText(/Liên kết trực tuyến/), 'http://example.com');
  await user.click(screen.getByRole('button', { name: 'Lưu sự kiện' }));
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByText(/phải là địa chỉ HTTPS/)).toBeInTheDocument();
});
