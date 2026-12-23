import { billingPeriodLabel, subscriptionStatus } from '../model/labels';
import type { Subscription } from '../model/contracts';
import { DetailList, StatusBadge } from '@/shared/ui';
import { formatDate, formatVnd } from '@/shared/utils/formatMoney';

export function TermSummary({ term }: { term: Subscription }) {
  return (
    <DetailList
      items={[
        {
          label: 'Gói',
          value: `${term.planVersion.planName ?? 'Gói nền tảng'} (phiên bản ${term.planVersion.versionNo})`,
        },
        {
          label: 'Trạng thái',
          value: (
            <StatusBadge
              {...subscriptionStatus(term.status, term.paymentVerified, term.operation)}
            />
          ),
        },
        {
          label: 'Giá',
          value: `${formatVnd(term.planVersion.priceAmount)} / ${billingPeriodLabel(term.planVersion.billingPeriod).toLowerCase()}`,
        },
        {
          label: 'Thời gian',
          value:
            term.status === 'PENDING_PAYMENT' && term.activatesImmediatelyOnPayment
              ? 'Chu kỳ mới bắt đầu khi thanh toán được xác nhận'
              : `${formatDate(term.startsAt) ?? ''} – ${formatDate(term.endsAt) ?? ''}`,
        },
        { label: 'Thanh toán', value: term.paymentVerified ? 'Đã xác nhận' : 'Chưa xác nhận' },
        ...(term.cancelledAt
          ? [{ label: 'Kết thúc', value: `Đã kết thúc ngày ${formatDate(term.cancelledAt)}` }]
          : []),
      ]}
    />
  );
}
