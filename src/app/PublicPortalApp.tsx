import { useState } from 'react';
import { createBrowserRouter, redirect, RouterProvider, type RouteObject } from 'react-router';
import { TenantSiteProvider, tenantHomeHref, useTenantSite } from '@/core/tenantSite';
import { authPaths } from '@/features/auth/authPaths';
import { AssociationLandingPage } from '@/features/landing/pages/AssociationLandingPage';
import { associationPublicNewsRoutes } from '@/features/landing/newsRoutes';
import { PageLoader, StatusPanel, buttonClassName } from '@/shared/ui';
import { NotFoundPage, RouteErrorPage } from './router/statusPages';

function AssociationPortalHome() {
  const portal = useTenantSite();
  if (portal.status === 'loading') return <PageLoader />;
  if (portal.status === 'resolved') return <AssociationLandingPage site={portal.site} />;
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <StatusPanel
        icon="association"
        title="Không tìm thấy trang hiệp hội"
        description="Bạn có thể trở về trang chính BizConnect."
        actions={
          <a href={tenantHomeHref(null)} className={buttonClassName('outline')}>
            Về trang chính
          </a>
        }
      />
    </div>
  );
}

function redirectToApplicationHost(path: string, requestUrl: string) {
  const current = new URL(requestUrl);
  const destination = new URL(path, tenantHomeHref(null));
  destination.search = current.search;
  return redirect(destination.toString());
}

const applicationAuthRoutes: RouteObject[] = Object.values(authPaths).map((path) => ({
  path: path.replace(/^\//, ''),
  loader: ({ request }) => redirectToApplicationHost(path, request.url),
}));

export default function PublicPortalApp({
  hostname,
  baseDomains,
}: {
  hostname?: string;
  baseDomains?: readonly string[];
}) {
  const [router] = useState(() =>
    createBrowserRouter([
      {
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <AssociationPortalHome /> },
          ...associationPublicNewsRoutes,
          ...applicationAuthRoutes,
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ]),
  );

  return (
    <TenantSiteProvider hostname={hostname} baseDomains={baseDomains}>
      <RouterProvider router={router} />
    </TenantSiteProvider>
  );
}
