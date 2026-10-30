import { useState } from 'react';
import { apiRequest } from '@/core/api';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import { BILLING_API } from '../model/paymentExperience';
import { paymentLifecycleError } from '../model/paymentConfigurationError';

/** Only PLATFORM receivables: SA's read access to tenant invoices never grants cancellation. */
export function ReceiverInvoiceCancellation({
  invoiceId,
  tenantId,
  version,
  onCancelled,
  disabled = false,
}: {
  invoiceId: string;
  tenantId: string;
  version: number;
  onCancelled: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const action = useSubmitAction((signal) =>
    apiRequest(`${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/void`, {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
      query: { iamScopeType: 'PLATFORM', tenantId },
      body: { version },
    }),
  );
  return (
    <>
      <Button
        variant="danger"
        disabled={disabled || action.pending}
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        Hủy hóa đơn
      </Button>
      <ConfirmDialog
        open={open}
        title="Hủy hóa đơn chưa thanh toán?"
        confirmLabel="Hủy hóa đơn"
        cancelLabel="Quay lại"
        confirmVariant="danger"
        busy={action.pending}
        onCancel={() => setOpen(false)}
        description="Hệ thống kiểm tra và đóng các đơn PayOS trước khi hủy. Không thể hủy nếu đã nhận tiền hoặc chưa xác minh được kết quả."
        onConfirm={async () => {
          const result = await action.run();
          if (result.status === 'success') {
            setOpen(false);
            onCancelled();
          }
          if (result.status === 'error')
            setError(
              paymentLifecycleError(result.error) ?? getErrorMessage(normalizeError(result.error)),
            );
        }}
      >
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </ConfirmDialog>
    </>
  );
}
