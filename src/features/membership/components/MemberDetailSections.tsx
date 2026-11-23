import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { EntityName, NamedRecordFacts as RecordFacts } from '@/features/directory';
import { invoiceStatus } from '@/features/platform';
import { text, type Row } from '@/shared/types/records';
import { Button, Icon, StatusBadge } from '@/shared/ui';
import { RecordPanel } from '@/shared/ui/RecordView';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { historicalReason, historyNames } from '../model/membershipHistory';
import { MembershipHistoryTimeline } from './MembershipHistoryTimeline';
import { MembershipSectionHeading } from './MembershipSectionHeading';

/** The business's own membership: status, current package and term, join date. */
export function BusinessMemberFacts({ membership: m }: { membership: Row }) {
  return (
    <dl className="biz-member-facts grid gap-4 sm:grid-cols-2">
      <div>
        <dt className="mb-2 flex items-center gap-2 text-caption text-fg-muted">
          <Icon name="shield" className="h-4 w-4" />
          Tư cách hội viên
        </dt>
        <dd>
          <StatusBadge
            label={membershipStatus[text(m, 'status')] ?? text(m, 'status')}
            tone={
              m.status === 'ACTIVE'
                ? 'success'
                : m.status === 'SUSPENDED' || m.status === 'PENDING_FEE'
                  ? 'warning'
                  : 'neutral'
            }
          />
        </dd>
      </div>
      <div>
        <dt className="flex items-center gap-2 text-caption text-fg-muted">
          <Icon name="sparkles" className="h-4 w-4" />
          {m.status === 'CANCELLED' || m.status === 'EXPIRED' ? 'Gói gần nhất' : 'Gói đang sử dụng'}
        </dt>
        <dd className="mt-1 font-semibold">
          {m.startsAt && m.packageId ? (
            <EntityName kind="package" id={text(m, 'packageId')} name={text(m, 'packageName')} />
          ) : (
            'Chưa kích hoạt gói'
          )}
        </dd>
      </div>
      <div>
        <dt className="flex items-center gap-2 text-caption text-fg-muted">
          <Icon name="events" className="h-4 w-4" />
          Kỳ gói đang sử dụng
        </dt>
        <dd className="mt-1">
          {m.currentTermStartsAt && m.currentTermEndsAt
            ? `${formatDate(text(m, 'currentTermStartsAt'))} – ${formatDate(text(m, 'currentTermEndsAt'))}`
            : 'Chưa có kỳ gói đã kích hoạt'}
        </dd>
      </div>
      <div>
        <dt className="flex items-center gap-2 text-caption text-fg-muted">
          <Icon name="clock" className="h-4 w-4" />
          Ngày gia nhập
        </dt>
        <dd className="mt-1">{formatDate(text(m, 'createdAt')) || 'Chưa có thông tin'}</dd>
      </div>
    </dl>
  );
}

/** Business view: membership status changes, newest first. */
export function BusinessMemberHistory({
  items,
  loading,
  feedback,
}: {
  items: Row[];
  loading: boolean;
  feedback: ReactNode;
}) {
  return (
    <RecordPanel
      title={
        <MembershipSectionHeading icon="clock">Lịch sử tham gia hiệp hội</MembershipSectionHeading>
      }
    >
      <p className="mb-6 text-body text-fg-secondary">
        Các mốc thay đổi tư cách hội viên, mới nhất ở trên. Hóa đơn và biên nhận được lưu riêng
        trong{' '}
        <Link className="text-primary underline" to="/business/payments">
          Lịch sử giao dịch
        </Link>
        .
      </p>
      {feedback}
      <MembershipHistoryTimeline items={items} loading={loading} />
    </RecordPanel>
  );
}

/** Association view: package purchases or membership history of one member. */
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
  return (
    <div>
      {feedback}
      <RecordPanel title={section === 'package-history' ? 'Lịch sử gói' : 'Lịch sử hội viên'}>
        {items.length === 0 && !loading ? <p>Chưa có dữ liệu.</p> : null}
        {items.map((r, i) => (
          <div className="space-y-3 border-t border-border py-4" key={i}>
            <RecordFacts
              value={
                section === 'history'
                  ? {
                      ...r,
                      eventType: historyNames[text(r, 'eventType')] ?? r.eventType,
                      reason: historicalReason(r),
                      occurredAt: formatDateTime(text(r, 'occurredAt')),
                      fromStatus: membershipStatus[text(r, 'fromStatus')] ?? r.fromStatus,
                      toStatus: membershipStatus[text(r, 'toStatus')] ?? r.toStatus,
                    }
                  : {
                      ...r,
                      status: invoiceStatus(
                        text(r, 'status') === 'PENDING' ? 'ISSUED' : text(r, 'status'),
                      ).label,
                    }
              }
              fields={
                section === 'package-history'
                  ? {
                      packageName: 'Gói hội viên',
                      status: 'Trạng thái',
                      createdAt: 'Ngày đăng ký',
                      startsAt: 'Bắt đầu',
                      endsAt: 'Kết thúc',
                    }
                  : {
                      eventType: 'Thao tác',
                      fromStatus: 'Trước',
                      toStatus: 'Sau',
                      reason: 'Lý do',
                      occurredAt: 'Thời điểm',
                    }
              }
            />
            {section === 'package-history' &&
            r.status === 'PENDING' &&
            (r.subscriptionId || r.billingInvoiceId) ? (
              <Button variant="outline" disabled={!writable} onClick={() => onCancelPending(r)}>
                Hủy khoản mua đang chờ
              </Button>
            ) : null}
            {section === 'package-history' && r.billingInvoiceId ? (
              <Link
                className="text-primary underline"
                to={`/association/billing/invoices/${r.billingInvoiceId}`}
              >
                Xem hóa đơn
              </Link>
            ) : null}
          </div>
        ))}
      </RecordPanel>
    </div>
  );
}
