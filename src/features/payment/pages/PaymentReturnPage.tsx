import { useCallback } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { apiRequest, billingPath } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Alert, Button } from '@/shared/ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Facts, ResourceStatus } from '@/shared/ui/ManagementControls';
import { isGuid } from '@/shared/types/serverRecords';

interface PaymentStatus {
  intent: { paymentIntentId: string; status: string; requestedAmount: number };
  invoice: { invoiceId: string; status: string; remainingAmount: number };
}
export function PaymentReturnPage() {
  const { account, accessContext } = useAuth();
  const [search] = useSearchParams();
  const id = search.get('paymentIntentId') ?? '';
  const registrationId = search.get('registrationId') ?? '';
  if (account && isGuid(id) && isGuid(registrationId))
    return (
      <Navigate
        replace
        to={`/association-registration/${registrationId}/payment?paymentIntentId=${encodeURIComponent(id)}`}
      />
    );
  if (!account || accessContext.status !== 'resolved' || !accessContext.scopeId || !isGuid(id)) {
    return (
      <div className="space-y-4 p-6">
        <h1 className="text-h1 font-bold">Kiểm tra thanh toán</h1>
        <Alert>
          Về trang của bạn để kiểm tra hóa đơn. Đường dẫn quay về chưa đủ thông tin để tra cứu.
        </Alert>
        <Link className="text-primary underline" to="/app">
          Về trang của tôi
        </Link>
      </div>
    );
  }
  return (
    <Result
      key={`${account.id}:${accessContext.scopeId}:${id}`}
      id={id}
      scopeType={accessContext.scopeType}
      scopeId={accessContext.scopeId}
    />
  );
}
function Result({ id, scopeType, scopeId }: { id: string; scopeType: string; scopeId: string }) {
  const path = billingPath(`/api/billing/payment-intents/${encodeURIComponent(id)}`);
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const query = { iamScopeType: scopeType, iamScopeId: scopeId };
      await apiRequest(`${path}/refresh`, {
        method: 'POST',
        authenticated: true,
        replayOnUnauthorized: false,
        query,
        signal,
      });
      return apiRequest<PaymentStatus>(path, { authenticated: true, query, signal });
    },
    [path, scopeType, scopeId],
  );
  const resource = useAsyncResource(loader);
  const paid = resource.data?.invoice.status === 'PAID';
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <h1 className="text-h1 font-bold">Kiểm tra thanh toán</h1>
      <Alert>
        Trạng thái được xác minh từ hệ thống thanh toán. Thông tin trên đường dẫn quay về không phải
        xác nhận đã trả tiền.
      </Alert>
      <ResourceStatus {...resource} />
      {resource.data ? (
        <>
          <Alert tone={paid ? 'success' : 'info'}>
            {paid
              ? 'Đã thanh toán.'
              : ['FAILED', 'CANCELLED', 'EXPIRED'].includes(resource.data.intent.status)
                ? 'Lần thanh toán này không thành công. Bạn có thể quay lại hóa đơn.'
                : 'Chưa xác nhận thanh toán đủ. Hãy kiểm tra lại sau ít phút.'}
          </Alert>
          <Facts
            values={{
              'Số tiền thanh toán': resource.data.intent.requestedAmount.toLocaleString('vi-VN'),
              'Còn phải thanh toán': resource.data.invoice.remainingAmount.toLocaleString('vi-VN'),
            }}
          />
        </>
      ) : null}
      <Link className="text-primary underline" to="/app">
        Về trang của tôi
      </Link>
      <Button variant="outline" disabled={resource.status === 'loading'} onClick={resource.reload}>
        Kiểm tra lại thanh toán
      </Button>
    </div>
  );
}
