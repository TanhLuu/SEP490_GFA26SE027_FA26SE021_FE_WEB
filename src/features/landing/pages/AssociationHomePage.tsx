import { tenantHomeHref, useTenantSite } from '@/core/tenantSite';
import { ErrorScreen, PageLoader, buttonClassName } from '@/shared/ui';
import { AssociationLandingPage } from './AssociationLandingPage';
import { PageSeo } from '@/core/seo/PageSeo';

export function PortalStatusPage({ unavailable = false }: { unavailable?: boolean }) {
  return (
    <>
      <PageSeo
        title="Không tìm thấy trang hiệp hội | BizConnect"
        description="Trang hiệp hội không có sẵn."
        noIndex
      />
      <ErrorScreen
        code={unavailable ? undefined : '404'}
        icon="association"
        title={unavailable ? 'Chưa tải được trang hiệp hội' : 'Không tìm thấy trang hiệp hội'}
        description={
          unavailable
            ? 'Trang giới thiệu tạm thời chưa phản hồi. Hãy thử lại sau ít phút hoặc trở về trang chính BizConnect.'
            : 'Địa chỉ này không thuộc hiệp hội nào đang hoạt động trên BizConnect, hoặc trang đã ngừng công khai.'
        }
        actions={
          <a href={tenantHomeHref(null)} className={buttonClassName()}>
            Về trang chính BizConnect
          </a>
        }
      />
    </>
  );
}

/** Subdomains expose only the public association introduction and public news. */
export function AssociationHomePage() {
  const portal = useTenantSite();
  if (portal.status === 'loading') return <PageLoader />;
  if (portal.status === 'resolved') return <AssociationLandingPage site={portal.site} />;
  return <PortalStatusPage />;
}
