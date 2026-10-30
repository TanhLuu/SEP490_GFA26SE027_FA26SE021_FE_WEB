import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useTenantPermission } from '@/features/tenant/model/useTenantPermission';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { SectionTabs } from '@/shared/ui/SectionTabs';
import { InvoiceListPage } from './BillingPages';

const Receiving = lazy(async () => ({
  default: (await import('./BillingPages')).BillingCatalogPage,
}));
const Platform = lazy(async () => ({
  default: (await import('@/features/subscription/pages/PlatformPackagePage')).PlatformPackagePage,
}));

export function AssociationFinancePage() {
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  const canReadPlan = useTenantPermission('TENANT_SUBSCRIPTION_READ');
  const canReadQuota = useTenantPermission('TENANT_QUOTA_READ');
  const canReadUsage = useTenantPermission('TENANT_USAGE_READ');
  const admin =
    accessContext.status === 'resolved' &&
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT';
  const requestedTab = params.get('tab');
  const tab = admin
    ? requestedTab === 'platform' || requestedTab === 'receiving'
      ? requestedTab
      : 'invoices'
    : 'platform';
  const platform = tab === 'platform';
  const receiving = tab === 'receiving';
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Phí & thanh toán"
        description="Theo dõi khoản thu của hiệp hội và quản lý gói nền tảng trong cùng một nơi."
      />
      <SectionTabs
        label="Tài chính hiệp hội"
        items={[
          ...(admin
            ? [
                {
                  to: '/association/billing',
                  label: 'Hóa đơn thu phí',
                  active: !platform && !receiving,
                },
              ]
            : []),
          ...(canReadPlan || canReadQuota || canReadUsage
            ? [
                {
                  to: '/association/billing?tab=platform',
                  label: 'Gói nền tảng & hạn mức',
                  active: platform,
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
        {platform ? (
          <Platform />
        ) : admin ? (
          receiving ? (
            <Receiving embedded />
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
