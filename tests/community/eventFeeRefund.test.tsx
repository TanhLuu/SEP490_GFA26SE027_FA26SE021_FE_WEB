import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { EventFeeRefundPanel } from '@/features/community/components/EventFeeRefundPanel';
import type { EventRegistrationDto } from '@/features/community/model/eventContracts';
import { AppError } from '@/core/errors';

const api = vi.hoisted(() => ({
  feeRefunds: vi.fn(),
  refundHistory: vi.fn(),
  recordRefund: vi.fn(),
  revokeRefund: vi.fn(),
}));

vi.mock('@/features/community/api/eventApi', () => ({ eventApi: api, checkInApi: {} }));

function registration(
  id: string,
  payment: EventRegistrationDto['payment'],
  companyName = `Công ty ${id}`,
): EventRegistrationDto {
  return {
    registrationId: id,
    eventId: 'event-1',
    accountId: `account-${id}`,
    companyId: `company-${id}`,
    companyName,
    accountName: `Người ${id}`,
    membershipId: null,
    status: 'CANCELLED',
    registeredAt: '2026-11-20T03:00:00Z',
    cancelledAt: '2026-11-25T03:00:00Z',
    billingInvoiceId: payment ? `invoice-${id}` : null,
    version: 2,
    payment,
  };
}

type Payment = NonNullable<EventRegistrationDto['payment']>;

const paid = (id: string, refund: Payment['refund'] = null) =>
  registration(id, {
    registrationId: id,
    invoiceId: `invoice-${id}`,
    invoiceNumber: `INV-${id}`,
    status: 'PAID',
    paidAmount: 150000,
    refund,
  });

async function rowOf(name: string): Promise<HTMLElement> {
  const row = (await screen.findByText(name)).closest('tr');
  if (!row) throw new Error(`No table row for ${name}`);
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.feeRefunds.mockResolvedValue({
    items: [
      paid('a'),
      paid('b', {
        eventFeeRefundId: 'refund-b-1',
        amount: 150000,
        refundedOn: '2026-11-26',
        note: 'VCB 123',
        confirmedBy: 'admin',
        confirmedAt: '2026-11-26T03:00:00Z',
      }),
    ],
    totalCount: 2,
    page: 1,
    pageSize: 20,
  });
});

const statement = (id: string, confirmedAt: string, revoked?: { at: string; reason: string }) => ({
  eventFeeRefundId: id,
  amount: 150000,
  refundedOn: '2026-11-24',
  note: `Ghi chú ${id}`,
  status: revoked ? ('REVOKED' as const) : ('CONFIRMED' as const),
  confirmedBy: 'admin',
  confirmedAt,
  revokedBy: revoked ? 'admin' : null,
  revokedAt: revoked?.at ?? null,
  revokeReason: revoked?.reason ?? null,
});

test('WEB-EVENT-004 [N] cancelled paid event lists the collected fees page by page with only their refund state', async () => {
  render(<EventFeeRefundPanel tenantId="tenant-1" eventId="event-1" canRecord />);

  const rowA = await rowOf('Người a');
  expect(within(rowA).getByText('Chưa ghi nhận hoàn')).toBeVisible();
  const rowB = await rowOf('Người b');
  expect(within(rowB).getByText(/Đã hoàn ngày/)).toBeVisible();
  // Notes and reasons stay in the detail popup, not in the table.
  expect(within(rowB).queryByText(/VCB 123/)).not.toBeInTheDocument();
  expect(api.feeRefunds).toHaveBeenCalledWith(
    'tenant-1',
    'event-1',
    { page: 1, pageSize: 20 },
    expect.any(AbortSignal),
  );
});

test('WEB-EVENT-008 [N] the detail popup shows every recording and withdrawal with its reason', async () => {
  api.refundHistory.mockResolvedValue([
    statement('s2', '2026-11-26T03:00:00Z'),
    statement('s1', '2026-11-24T03:00:00Z', {
      at: '2026-11-25T03:00:00Z',
      reason: 'Chưa chuyển khoản',
    }),
  ]);
  render(<EventFeeRefundPanel tenantId="tenant-1" eventId="event-1" canRecord={false} />);

  const rowB = await rowOf('Người b');
  await userEvent.click(within(rowB).getByRole('button', { name: 'Chi tiết' }));
  const dialog = screen.getByRole('dialog');
  const history = await within(dialog).findByRole('list', { name: 'Lịch sử ghi nhận hoàn phí' });

  expect(api.refundHistory).toHaveBeenCalledWith(
    'tenant-1',
    'event-1',
    'b',
    expect.any(AbortSignal),
  );
  expect(within(dialog).getByText('VCB 123')).toBeVisible();
  const steps = within(history).getAllByRole('listitem');
  expect(steps.map((step) => step.textContent)).toEqual([
    expect.stringMatching(/^Ghi nhận đã hoàn.*Ghi chú s2/),
    expect.stringMatching(/^Bỏ ghi nhận.*Lý do: Chưa chuyển khoản/),
    expect.stringMatching(/^Ghi nhận đã hoàn.*Ghi chú s1/),
  ]);
});

test('WEB-EVENT-005 [N] the admin records a refund with its date and bank reference', async () => {
  api.recordRefund.mockResolvedValue({});
  render(<EventFeeRefundPanel tenantId="tenant-1" eventId="event-1" canRecord />);

  const rowA = await rowOf('Người a');
  await userEvent.click(within(rowA).getByRole('button', { name: 'Ghi nhận đã hoàn' }));
  const dialog = screen.getByRole('dialog');
  const confirm = within(dialog).getByRole('button', { name: 'Ghi nhận đã hoàn' });
  // The bank reference is what the company checks against its statement.
  expect(confirm).toBeDisabled();
  await userEvent.type(within(dialog).getByRole('textbox', { name: /Mã giao dịch/ }), 'ACB 999');
  await userEvent.click(confirm);

  expect(api.recordRefund).toHaveBeenCalledWith(
    'tenant-1',
    'event-1',
    'a',
    expect.objectContaining({
      note: 'ACB 999',
      refundedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    }),
    expect.any(AbortSignal),
  );
  expect(api.feeRefunds).toHaveBeenCalledTimes(2);
});

test('WEB-EVENT-006 [B] withdrawing a statement needs a reason', async () => {
  api.revokeRefund.mockResolvedValue({});
  render(<EventFeeRefundPanel tenantId="tenant-1" eventId="event-1" canRecord />);

  const rowB = await rowOf('Người b');
  await userEvent.click(within(rowB).getByRole('button', { name: 'Bỏ ghi nhận' }));
  const dialog = screen.getByRole('dialog');
  const confirm = within(dialog).getByRole('button', { name: 'Bỏ ghi nhận' });
  expect(confirm).toBeDisabled();
  await userEvent.type(within(dialog).getByRole('textbox', { name: /Lý do/ }), 'Bấm nhầm');
  await userEvent.click(confirm);

  expect(api.revokeRefund).toHaveBeenCalledWith(
    'tenant-1',
    'event-1',
    'b',
    { eventFeeRefundId: 'refund-b-1', reason: 'Bấm nhầm' },
    expect.any(AbortSignal),
  );
});

test('WEB-EVENT-007 [A] staff read the refund table without actions', async () => {
  render(<EventFeeRefundPanel tenantId="tenant-1" eventId="event-1" canRecord={false} />);

  await screen.findByText('Người a');
  expect(screen.queryByRole('button', { name: 'Ghi nhận đã hoàn' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Bỏ ghi nhận' })).not.toBeInTheDocument();
});

test.each(['replaced', 'withdrawn'] as const)(
  'a stale withdrawal reloads the list and blocks the old dialog when the statement was %s',
  async (change) => {
    render(<EventFeeRefundPanel tenantId="tenant-1" eventId="event-1" canRecord />);
    const rowB = await rowOf('Người b');
    await userEvent.click(within(rowB).getByRole('button', { name: 'Bỏ ghi nhận' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Lý do/ }), 'Tab cũ');

    api.feeRefunds.mockResolvedValue({
      items: [
        paid('b', change === 'replaced' ? statement('refund-b-2', '2026-11-27T03:00:00Z') : null),
      ],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    });
    api.revokeRefund.mockRejectedValueOnce(
      new AppError({ category: 'conflict', status: 409, code: 'EVENT_FEE_REFUND_CHANGED' }),
    );
    const confirm = within(dialog).getByRole('button', { name: 'Bỏ ghi nhận' });
    await userEvent.click(confirm);

    expect(
      await within(dialog).findByText(
        'Ghi nhận hoàn phí đã thay đổi hoặc không còn phù hợp. Vui lòng xem lại thông tin mới nhất rồi thử lại.',
      ),
    ).toBeVisible();
    await waitFor(() => expect(api.feeRefunds).toHaveBeenCalledTimes(2));
    expect(confirm).toBeDisabled();
    expect(api.revokeRefund).toHaveBeenCalledWith(
      'tenant-1',
      'event-1',
      'b',
      { eventFeeRefundId: 'refund-b-1', reason: 'Tab cũ' },
      expect.any(AbortSignal),
    );
    // A form submission also stays blocked after the list reloads; never retry with the new ID.
    const form = confirm.closest('form');
    if (!form) throw new Error('No withdrawal form');
    fireEvent.submit(form);
    expect(api.revokeRefund).toHaveBeenCalledTimes(1);
    expect(api.recordRefund).not.toHaveBeenCalled();

    if (change === 'replaced') {
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      const currentRow = await rowOf('Người b');
      await userEvent.click(within(currentRow).getByRole('button', { name: 'Bỏ ghi nhận' }));
      const currentDialog = screen.getByRole('dialog');
      await userEvent.type(
        within(currentDialog).getByRole('textbox', { name: /Lý do/ }),
        'Bản mới',
      );
      api.revokeRefund.mockResolvedValueOnce({});
      await userEvent.click(within(currentDialog).getByRole('button', { name: 'Bỏ ghi nhận' }));
      expect(api.revokeRefund).toHaveBeenLastCalledWith(
        'tenant-1',
        'event-1',
        'b',
        { eventFeeRefundId: 'refund-b-2', reason: 'Bản mới' },
        expect.any(AbortSignal),
      );
    }
  },
);
