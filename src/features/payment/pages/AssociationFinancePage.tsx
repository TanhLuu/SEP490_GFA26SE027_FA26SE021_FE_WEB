import { Suspense } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { BillingCatalogPage, InvoiceListPage } from './BillingPages';

/** `/association/billing` (and `?tab=receiving`): both sections are sidebar entries. */
export function AssociationFinancePage() {
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  const admin =
    accessContext.status === 'resolved' &&
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT';
  const requestedTab = params.get('tab');
  if (requestedTab === 'platform') {
    return <Navigate to="/association/subscription" replace />;
  }
  const receiving = admin && requestedTab === 'receiving';
  return (
    <ManagementWorkspace
      category="Hóa đơn & Thanh toán"
      icon="payments"
      header={
        <PageHeader
          title={receiving ? 'Tài khoản nhận tiền' : 'Hóa đơn thu phí'}
          description={
            receiving
              ? 'Tài khoản PayOS nhận phí hội viên và phí sự kiện; BizConnect duyệt trước khi nhận tiền.'
              : 'Hóa đơn phí gói hội viên và phí sự kiện của doanh nghiệp.'
          }
        />
      }
    >
      <Suspense fallback={<LoadingBlock rows={3} />}>
        {admin ? (
          receiving ? (
            <BillingCatalogPage embedded />
          ) : (
            <InvoiceListPage embedded />
          )
        ) : (
          <Alert>Tài khoản chưa được cấp quyền xem thông tin này.</Alert>
        )}
      </Suspense>
    </ManagementWorkspace>
  );
}
