import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { text, type Row } from '@/shared/types/records';
import { Button, DataTable, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { historicalReason, historyNames } from '../model/membershipHistory';
import {
  formatTermDate,
  orderHistory,
  orderPackageTerms,
  packageTermView,
  type PackageTermView,
} from '../model/memberRecordCards';

/** Older package terms and history lines shown before "Xem thêm". */
const PAST_TERMS = 5;
const HISTORY_LINES = 8;

export function AssociationMemberRecords({
  section,
  items,
  loading,
  writable,
  feedback,
  onCancelPending,
}: {
  section: string;
  items: readonly Row[];
  loading: boolean;
  writable: boolean;
  feedback: ReactNode;
  onCancelPending: (purchase: Row) => void;
}) {
  const packages = section === 'package-history';
  return (
    <div className="space-y-4">
      {feedback}
      {items.length === 0 && !loading ? (
        <Card title={packages ? 'Lịch sử gói' : 'Lịch sử hội viên'}>
          <p className="text-body text-fg-secondary">
            {packages ? 'Hội viên chưa mua gói nào.' : 'Chưa có thay đổi nào.'}
          </p>
        </Card>
      ) : packages ? (
        <PackageHistory items={items} writable={writable} onCancelPending={onCancelPending} />
      ) : (
        <MembershipHistory items={items} />
      )}
    </div>
  );
}

function Card({
  title,
  aside,
  children,
  className = '',
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bizconnect-card rounded-lg border border-border bg-surface p-4 shadow-card md:p-5 ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-body font-semibold text-fg">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function termRange(row: Row): string {
  const starts = formatTermDate(text(row, 'startsAt'));
  const ends = formatTermDate(text(row, 'endsAt'));
  if (!starts && !ends) return 'Bắt đầu sau khi thanh toán';
  return `${starts ?? '…'} → ${ends ?? 'chưa xác định'}`;
}

function invoicePath(row: Row): string | null {
  const id = text(row, 'billingInvoiceId');
  return id ? `/association/billing/invoices/${id}` : null;
}

type Term = { row: Row; view: PackageTermView };

/**
 * What the association needs first: the package in use now, then what waits (unpaid or prepaid
 * terms), then a short table of earlier terms that unfolds on demand.
 */
function PackageHistory({
  items,
  writable,
  onCancelPending,
}: {
  items: readonly Row[];
  writable: boolean;
  onCancelPending: (purchase: Row) => void;
}) {
  const [now] = useState(() => Date.now());
  const [showAll, setShowAll] = useState(false);
  const terms: Term[] = orderPackageTerms(items, now).map((row) => ({
    row,
    view: packageTermView(row, now),
  }));
  const current = terms.find((term) => term.view.state === 'active');
  const waiting = terms.filter(
    (term) => term.view.state === 'pending' || term.view.state === 'upcoming',
  );
  const past = terms.filter((term) => term !== current && !waiting.includes(term));
  const shownPast = showAll ? past : past.slice(0, PAST_TERMS);
  return (
    <>
      <div className={`grid items-start gap-4 ${waiting.length ? 'lg:grid-cols-[3fr_2fr]' : ''}`}>
        <Card title="Gói đang dùng">
          {current ? (
            <CurrentTerm term={current} />
          ) : (
            <p className="text-body text-fg-secondary">Hội viên chưa có gói đang hiệu lực.</p>
          )}
        </Card>
        {waiting.length ? (
          <Card title="Chờ thanh toán và sắp bắt đầu">
            <ul className="divide-y divide-border">
              {waiting.map(({ row, view }, index) => {
                const invoice = invoicePath(row);
                const cancellable =
                  view.state === 'pending' && Boolean(row.subscriptionId || row.billingInvoiceId);
                return (
                  <li key={index} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-fg">
                        {text(row, 'packageName') || 'Gói hội viên'}
                      </span>
                      <StatusBadge label={view.label} tone={view.tone} />
                    </div>
                    <p className="text-caption text-fg-secondary">{termRange(row)}</p>
                    {invoice || cancellable ? (
                      <div className="flex flex-wrap items-center gap-3">
                        {invoice ? (
                          <Link to={invoice} className="text-caption font-semibold text-primary">
                            Xem hóa đơn
                          </Link>
                        ) : null}
                        {cancellable ? (
                          <Button
                            variant="danger-outline"
                            disabled={!writable}
                            onClick={() => onCancelPending(row)}
                          >
                            Hủy khoản mua đang chờ
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}
      </div>
      {past.length ? (
        <Card
          title="Các kỳ trước"
          aside={<span className="text-caption text-fg-secondary">{past.length} kỳ</span>}
        >
          <DataTable<Term>
            caption="Các kỳ gói trước"
            rows={shownPast}
            rowKey={({ row }) => `${text(row, 'createdAt')}-${text(row, 'startsAt')}`}
            columns={[
              {
                header: 'Gói',
                cell: ({ row }) => (
                  <span className="font-semibold text-fg">
                    {text(row, 'packageName') || 'Gói hội viên'}
                  </span>
                ),
              },
              { header: 'Thời gian', cell: ({ row }) => termRange(row) },
              {
                header: 'Trạng thái',
                cell: ({ view }) => <StatusBadge label={view.label} tone={view.tone} />,
              },
              {
                header: '',
                align: 'right',
                cell: ({ row }) => {
                  const invoice = invoicePath(row);
                  return invoice ? (
                    <Link to={invoice} className="text-caption font-semibold text-primary">
                      Hóa đơn
                    </Link>
                  ) : null;
                },
              },
            ]}
          />
          {past.length > PAST_TERMS ? (
            <div className="mt-3 flex justify-center">
              <Button variant="ghost" onClick={() => setShowAll((value) => !value)}>
                {showAll ? 'Thu gọn' : `Xem thêm ${past.length - PAST_TERMS} kỳ`}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}

function CurrentTerm({ term: { row, view } }: { term: Term }) {
  const invoice = invoicePath(row);
  const percent = view.progress === null ? null : Math.round(view.progress * 100);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-h3 font-semibold text-fg">
          {text(row, 'packageName') || 'Gói hội viên'}
        </p>
        <StatusBadge label={view.label} tone={view.tone} />
      </div>
      <p className="text-body text-fg">{termRange(row)}</p>
      {percent !== null ? (
        <div className="space-y-1">
          <div
            className="h-2 overflow-hidden rounded-pill bg-subtle"
            role="progressbar"
            aria-label="Thời gian đã dùng của kỳ gói"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className="h-full rounded-pill bg-success" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-caption text-fg-secondary">Còn {view.daysLeft} ngày</p>
        </div>
      ) : null}
      {invoice ? (
        <Link to={invoice} className="inline-block text-caption font-semibold text-primary">
          Xem hóa đơn
        </Link>
      ) : null}
    </div>
  );
}

/** One line per change, newest first: the day on the left, what happened and why on the right. */
function MembershipHistory({ items }: { items: readonly Row[] }) {
  const [showAll, setShowAll] = useState(false);
  const ordered = orderHistory(items);
  const shown = showAll ? ordered : ordered.slice(0, HISTORY_LINES);
  return (
    <Card
      title="Lịch sử hội viên"
      aside={<span className="text-caption text-fg-secondary">{ordered.length} thay đổi</span>}
    >
      <ol className="divide-y divide-border" aria-label="Các thay đổi hội viên, mới nhất ở trên">
        {shown.map((row, index) => {
          const event = text(row, 'eventType');
          const from = text(row, 'fromStatus');
          const to = text(row, 'toStatus');
          const reason = historicalReason(row);
          const at = text(row, 'occurredAt');
          return (
            <li
              key={text(row, 'historyId') || index}
              className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[9rem_1fr] sm:gap-4"
            >
              <time className="text-caption text-fg-secondary" dateTime={at}>
                {formatDateTime(at)}
              </time>
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-fg">{historyNames[event] ?? event}</p>
                {from !== to && (from || to) ? (
                  <p className="text-caption text-fg-secondary">
                    {from ? (membershipStatus[from] ?? from) : 'Mới'} →{' '}
                    <span className="font-semibold text-fg">
                      {to ? (membershipStatus[to] ?? to) : 'Không đổi'}
                    </span>
                  </p>
                ) : null}
                {reason ? (
                  <p className="whitespace-pre-line text-caption text-fg-secondary">
                    Lý do: {reason}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {ordered.length > HISTORY_LINES ? (
        <div className="mt-3 flex justify-center">
          <Button variant="ghost" onClick={() => setShowAll((value) => !value)}>
            {showAll ? 'Thu gọn' : `Xem thêm ${ordered.length - HISTORY_LINES} thay đổi`}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
