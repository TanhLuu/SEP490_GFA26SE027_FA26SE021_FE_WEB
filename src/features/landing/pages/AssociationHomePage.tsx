import { tenantHomeHref, useTenantSite } from '@/core/tenantSite';
import { PageLoader, StatusPanel, buttonClassName } from '@/shared/ui';
import { AssociationLandingPage } from './AssociationLandingPage';

export function PortalStatusPage({ unavailable = false }: { unavailable?: boolean }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <StatusPanel
        icon="association"
        title={unavailable ? 'Chưa tải được trang hiệp hội' : 'Không tìm thấy trang hiệp hội'}
        description="Bạn có thể trở về trang chính BizConnect."
        actions={
          <a href={tenantHomeHref(null)} className={buttonClassName()}>
            Về trang chính BizConnect
          </a>
        }
      />
    </div>
  );
}

/** Subdomains expose only the public association introduction and public news. */
export function AssociationHomePage() {
  const portal = useTenantSite();
  if (portal.status === 'loading') return <PageLoader />;
  if (portal.status === 'resolved') return <AssociationLandingPage site={portal.site} />;
  return <PortalStatusPage />;
}
