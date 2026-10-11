import {
  billingPeriodLabel,
  subscriptionOperationLabel,
  subscriptionStatus,
  type Subscription,
} from '@/features/platform';
import { DetailList, StatusBadge } from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';

export function TermSummary({ term }: { term: Subscription }) {
  return (
    <DetailList
      items={[
        { label: 'Trạng thái', value: <StatusBadge {...subscriptionStatus(term.status)} /> },
        { label: 'Loại kỳ', value: subscriptionOperationLabel(term.operation) },
        {
          label: 'Giá',
          value: `${formatMoney(term.planVersion.priceAmount) ?? ''} / ${billingPeriodLabel(term.planVersion.billingPeriod).toLowerCase()} (phiên bản ${term.planVersion.versionNo})`,
        },
        {
          label: 'Thời gian',
          value: `${formatDate(term.startsAt) ?? ''} – ${formatDate(term.endsAt) ?? ''}`,
        },
        { label: 'Thanh toán', value: term.paymentVerified ? 'Đã xác nhận' : 'Chưa xác nhận' },
        {
          label: 'Hủy',
          value: term.cancelAtPeriodEnd
            ? `Sẽ kết thúc khi hết kỳ${term.cancellationReason ? ` — ${term.cancellationReason}` : ''}`
            : null,
        },
      ]}
    />
  );
}
