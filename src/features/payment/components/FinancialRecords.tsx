import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { BILLING_API } from '../model/paymentExperience';

export function FinancialRecordDetails({
  kind,
  id,
  scope,
}: {
  kind: 'receipts';
  id: string;
  scope: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const resource = useResource<Row>(
    open ? `${BILLING_API}/${kind}/${encodeURIComponent(id)}` : null,
    scope,
  );
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={() => setOpen(!open)}>
        {open ? 'Đóng chi tiết' : 'Xem biên nhận'}
      </Button>
      {open ? (
        <>
          <ResourceFeedback {...resource} />
          <Button variant="ghost" disabled={resource.loading} onClick={resource.reload}>
            Tải lại chi tiết
          </Button>
          {resource.data && !resource.error ? (
            <RecordFacts
              value={resource.data}
              fields={{
                receiptNumber: 'Số biên nhận',
                invoiceId: 'Mã hóa đơn',
                paymentTransactionId: 'Mã giao dịch',
                issuedAt: 'Ngày phát hành',
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
