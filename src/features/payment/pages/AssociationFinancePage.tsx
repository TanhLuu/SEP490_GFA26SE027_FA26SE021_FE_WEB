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
  const receiving = requestedTab === 'receiving';
  // Staff whose role holds the invoice read permission see the invoice list, read-only.
  const invoiceReader =
    admin ||
    (accessContext.status === 'resolved' &&
      accessContext.role === 'CUSTOM' &&
      accessContext.permissions.includes('BILLING_INVOICE_READ'));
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
        {receiving ? (
          admin ? (
            <BillingCatalogPage embedded />
          ) : (
            <Alert>Chỉ Quản trị hiệp hội được xem và thay đổi tài khoản nhận tiền.</Alert>
          )
        ) : invoiceReader ? (
          <InvoiceListPage embedded />
        ) : (
          <Alert>Tài khoản chưa được cấp quyền xem thông tin này.</Alert>
        )}
      </Suspense>
    </ManagementWorkspace>
  );
}
