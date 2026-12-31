import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AssociationMemberRecords } from '@/features/membership/components/MemberDetailSections';
import { orderPackageTerms, packageTermView } from '@/features/membership/model/memberRecordCards';

const now = Date.parse('2026-12-15T00:00:00Z');
// The sections compare the terms with today, so today is fixed as well.
beforeEach(() => vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

const term = (over: Record<string, unknown>) => ({
  packageName: 'Gói Vàng',
  status: 'PAID',
  createdAt: '2026-11-01T00:00:00Z',
  startsAt: '2026-12-01T00:00:00Z',
  endsAt: '2026-12-31T00:00:00Z',
  billingInvoiceId: null,
  ...over,
});

function sectionOf(heading: string): HTMLElement {
  const section = screen.getByRole('heading', { name: heading }).closest('section');
  if (!section) throw new Error(`No section for ${heading}`);
  return section;
}

function itemAt(items: HTMLElement[], index: number): HTMLElement {
  const item = items[index];
  if (!item) throw new Error(`No list item ${index}`);
  return item;
}

test('WEB-MEMBER-CARD-001 [N] a package term reads as running, upcoming, pending, ended, replaced or cancelled', () => {
  const running = packageTermView(term({}), now);
  expect(running.state).toBe('active');
  expect(running.daysLeft).toBe(16);
  expect(running.progress).toBeCloseTo(14 / 30);
  expect(packageTermView(term({ startsAt: '2027-01-01T00:00:00Z' }), now).state).toBe('upcoming');
  expect(
    packageTermView(term({ status: 'PENDING', startsAt: null, endsAt: null }), now).state,
  ).toBe('pending');
  expect(packageTermView(term({ endsAt: '2026-12-10T00:00:00Z' }), now).state).toBe('ended');
  expect(packageTermView(term({ replacedAt: '2026-12-05T00:00:00Z' }), now).state).toBe('replaced');
  expect(packageTermView(term({ status: 'VOID' }), now).state).toBe('void');
});

test('WEB-MEMBER-CARD-002 [N] the running term comes first, then the newest purchases', () => {
  const ordered = orderPackageTerms(
    [
      term({
        packageName: 'Cũ',
        endsAt: '2026-11-30T00:00:00Z',
        createdAt: '2026-10-01T00:00:00Z',
      }),
      term({ packageName: 'Mới chờ', status: 'PENDING', createdAt: '2026-12-14T00:00:00Z' }),
      term({ packageName: 'Đang chạy' }),
    ],
    now,
  );
  expect(ordered.map((row) => row.packageName)).toEqual(['Đang chạy', 'Mới chờ', 'Cũ']);
});

test('WEB-MEMBER-CARD-003 [N] package history puts the running term first, then what waits, then a short table of past terms', () => {
  const cancel = vi.fn();
  const past = Array.from({ length: 7 }, (_, index) =>
    term({
      packageName: `Kỳ cũ ${index + 1}`,
      createdAt: `2025-0${index + 1}-01T00:00:00Z`,
      startsAt: `2025-0${index + 1}-01T00:00:00Z`,
      endsAt: `2025-0${index + 2}-01T00:00:00Z`,
    }),
  );
  render(
    <MemoryRouter>
      <AssociationMemberRecords
        section="package-history"
        items={[
          ...past,
          term({ packageName: 'Gói Vàng', billingInvoiceId: 'inv-now' }),
          term({
            packageName: 'Gói chờ',
            status: 'PENDING',
            billingInvoiceId: 'inv-1',
            startsAt: null,
            endsAt: null,
            createdAt: '2026-12-14T00:00:00Z',
          }),
        ]}
        loading={false}
        writable
        feedback={null}
        onCancelPending={cancel}
      />
    </MemoryRouter>,
  );
  const current = sectionOf('Gói đang dùng');
  expect(within(current).getByText('Gói Vàng')).toBeInTheDocument();
  expect(within(current).getByRole('progressbar')).toBeInTheDocument();
  const waiting = sectionOf('Chờ thanh toán và sắp bắt đầu');
  expect(within(waiting).getByText('Bắt đầu sau khi thanh toán')).toBeInTheDocument();
  expect(within(waiting).getByRole('link', { name: 'Xem hóa đơn' })).toHaveAttribute(
    'href',
    '/association/billing/invoices/inv-1',
  );
  within(waiting).getByRole('button', { name: 'Hủy khoản mua đang chờ' }).click();
  expect(cancel).toHaveBeenCalledTimes(1);
  // Only the five newest past terms show until asked.
  expect(screen.queryByText('Kỳ cũ 7')).toBeInTheDocument();
  expect(screen.queryByText('Kỳ cũ 1')).not.toBeInTheDocument();
  screen.getByRole('button', { name: 'Xem thêm 2 kỳ' }).click();
});

test('WEB-MEMBER-CARD-004 [N] membership history lists changes newest first, with before → after and the reason', () => {
  render(
    <MemoryRouter>
      <AssociationMemberRecords
        section="history"
        items={[
          {
            historyId: 'h1',
            eventType: 'APPROVED_PENDING_FEE',
            fromStatus: null,
            toStatus: 'PENDING_FEE',
            reason: '',
            occurredAt: '2026-10-01T00:00:00Z',
          },
          {
            historyId: 'h2',
            eventType: 'SUSPENDED',
            fromStatus: 'ACTIVE',
            toStatus: 'SUSPENDED',
            reason: 'Nợ hội phí',
            occurredAt: '2026-12-01T00:00:00Z',
          },
        ]}
        loading={false}
        writable
        feedback={null}
        onCancelPending={() => {}}
      />
    </MemoryRouter>,
  );
  const items = within(
    screen.getByRole('list', { name: 'Các thay đổi hội viên, mới nhất ở trên' }),
  ).getAllByRole('listitem');
  expect(within(itemAt(items, 0)).getByText('Tạm ngưng hội viên')).toBeInTheDocument();
  expect(items[0]).toHaveTextContent('Đang hoạt động → Tạm ngưng tư cách hội viên');
  expect(within(itemAt(items, 0)).getByText('Lý do: Nợ hội phí')).toBeInTheDocument();
  expect(within(itemAt(items, 1)).getByText('Chấp nhận gia nhập, chờ mua gói')).toBeInTheDocument();
});
