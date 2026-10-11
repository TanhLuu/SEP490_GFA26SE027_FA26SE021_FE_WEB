import { useState } from 'react';
import { apiRequest } from '@/core/api/httpClient';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { BILLING_API } from '../model/paymentExperience';

function canIssueReceipt(transaction: Row) {
  return (
    transaction.transactionType === 'PAYMENT' &&
    transaction.status === 'SUCCEEDED' &&
    !!transaction.verifiedAt &&
    Number(transaction.amount) > 0
  );
}

export function ReceiptIssueButton({
  invoiceId,
  transaction,
  scope,
  disabled,
  onIssued,
}: {
  invoiceId: string;
  transaction: Row;
  scope: Record<string, string>;
  disabled?: boolean;
  onIssued: () => void;
}) {
  const [receipt, setReceipt] = useState<Row>();
  const [error, setError] = useState<string>();
  const action = useSubmitAction((signal) =>
    apiRequest<Row>(
      `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/transactions/${encodeURIComponent(String(transaction.paymentTransactionId))}/receipt`,
      { method: 'POST', query: scope, authenticated: true, replayOnUnauthorized: false, signal },
    ),
  );
  if (!canIssueReceipt(transaction)) return null;
  return (
    <div className="space-y-3">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {receipt ? (
        <>
          <Alert tone="success">Đã phát hành biên nhận {String(receipt.receiptNumber)}.</Alert>
          <FinancialRecordDetails kind="receipts" id={String(receipt.receiptId)} scope={scope} />
        </>
      ) : (
        <Button
          variant="outline"
          disabled={disabled || action.pending}
          onClick={async () => {
            setError(undefined);
            const result = await action.run();
            if (result.status === 'success') {
              setReceipt(result.value);
              onIssued();
            } else if (result.status === 'error') setError(normalizeError(result.error).message);
          }}
        >
          Phát hành biên nhận
        </Button>
      )}
    </div>
  );
}

export function FinancialRecordDetails({
  kind,
  id,
  scope,
}: {
  kind: 'receipts' | 'refunds';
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
        {open ? 'Đóng chi tiết' : kind === 'receipts' ? 'Xem biên nhận' : 'Xem chi tiết hoàn tiền'}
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
              fields={
                kind === 'receipts'
                  ? {
                      receiptNumber: 'Số biên nhận',
                      invoiceId: 'Mã hóa đơn',
                      paymentTransactionId: 'Mã giao dịch',
                      issuedAt: 'Ngày phát hành',
                    }
                  : {
                      refundId: 'Mã hoàn tiền',
                      invoiceId: 'Mã hóa đơn',
                      originalTransactionId: 'Giao dịch gốc',
                      amount: 'Số tiền',
                      reason: 'Lý do',
                      status: 'Trạng thái',
                      requestedAt: 'Ngày yêu cầu',
                      completedAt: 'Hoàn tất',
                    }
              }
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
