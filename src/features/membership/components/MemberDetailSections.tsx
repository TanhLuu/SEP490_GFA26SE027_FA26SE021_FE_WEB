import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { NamedRecordFacts as RecordFacts } from '@/features/directory';
import { invoiceStatus } from '@/features/platform';
import { text, type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui';
import { RecordPanel } from '@/shared/ui/RecordView';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { historicalReason, historyNames } from '../model/membershipHistory';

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
