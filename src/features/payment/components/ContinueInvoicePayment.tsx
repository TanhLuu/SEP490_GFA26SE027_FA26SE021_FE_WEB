import { useState } from 'react';
import { useAuth } from '@/core/auth';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button } from '@/shared/ui';
import { paymentLifecycleError } from '../model/paymentConfigurationError';
import { resumeInvoiceCheckout } from '../model/invoiceCheckout';

export function ContinueInvoicePayment({
  invoiceId,
  companyId,
  disabled,
  onUpdated,
}: {
  invoiceId: string;
  companyId: string;
  disabled: boolean;
  onUpdated: () => void;
}) {
  const { account } = useAuth();
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const action = useSubmitAction((signal) => {
    if (!account) throw new Error('Vui lòng đăng nhập lại trước khi thanh toán.');
    return resumeInvoiceCheckout(account.id, companyId, invoiceId, signal);
  });
  async function resume() {
    setFeedback(undefined);
    const outcome = await action.run();
    if (outcome.status === 'skipped') return;
    if (outcome.status === 'error') {
      setFeedback({
        text:
          paymentLifecycleError(outcome.error) ?? getErrorMessage(normalizeError(outcome.error)),
        error: true,
      });
      onUpdated();
    } else if (outcome.value) {
      window.location.assign(outcome.value);
    } else {
      setFeedback({
        text: 'Trạng thái thanh toán đã thay đổi. Vui lòng kiểm tra hóa đơn đã cập nhật.',
        error: false,
      });
      onUpdated();
    }
  }
  return (
    <div className="space-y-3">
      <Button disabled={disabled || !account || action.pending} onClick={() => void resume()}>
        {action.pending ? 'Đang mở thanh toán…' : 'Tiếp tục thanh toán'}
      </Button>
      {feedback ? <Alert tone={feedback.error ? 'danger' : 'info'}>{feedback.text}</Alert> : null}
    </div>
  );
}
