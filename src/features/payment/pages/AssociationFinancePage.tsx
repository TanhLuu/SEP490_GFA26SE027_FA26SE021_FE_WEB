import { Suspense } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { SectionTabs } from '@/shared/ui/SectionTabs';
import { BillingCatalogPage, InvoiceListPage } from './BillingPages';

export function AssociationFinancePage() {
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  const admin =
    accessContext.status === 'resolved' &&
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT';
  const requestedTab = params.get('tab');
  const tab = admin && requestedTab === 'receiving' ? 'receiving' : 'invoices';
  const receiving = tab === 'receiving';
  if (requestedTab === 'platform') {
    return <Navigate to="/association/subscription" replace />;
  }
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Phí & thanh toán"
        description="Theo dõi hóa đơn thu phí và quản lý tài khoản nhận tiền của hiệp hội."
      />
      <SectionTabs
        label="Tài chính hiệp hội"
        items={[
          ...(admin
            ? [
                {
                  to: '/association/billing',
                  label: 'Hóa đơn thu phí',
                  active: !receiving,
                },
              ]
            : []),
          ...(admin
            ? [
                {
                  to: '/association/billing?tab=receiving',
                  label: 'Tài khoản nhận tiền',
                  active: receiving,
                },
              ]
            : []),
        ]}
      />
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
    </div>
  );
}
