import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { invoiceApi } from '../api/paymentApi';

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
  // kind is always 'receipts': the only financial record opened on its own.
  const resource = useResource<Row>(
    open ? (signal) => invoiceApi.receipt(id, scope, signal) : null,
    [open, kind, id, scope],
  );
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={() => setOpen(!open)}>
        {open ? 'Đóng chi tiết' : 'Xem biên nhận'}
      </Button>
      {open ? (
        <>
          <ResourceFeedback {...resource} />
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
