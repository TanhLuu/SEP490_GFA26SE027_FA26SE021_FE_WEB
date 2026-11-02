import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { TenantSiteProvider } from '@/core/tenantSite';
import { PortalColorScope } from '@/features/tenant/components/PortalColorScope';
import {
  AssociationHomePage,
  PortalStatusPage,
} from '@/features/landing/pages/AssociationHomePage';
import { associationPublicNewsRoutes } from '@/features/landing/newsRoutes';
import { PageLoader } from '@/shared/ui/PageLoader';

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
        hydrateFallbackElement: <PageLoader />,
        errorElement: <PortalStatusPage unavailable />,
        children: [
          { index: true, element: <AssociationHomePage /> },
          ...associationPublicNewsRoutes,
          { path: '*', element: <PortalStatusPage /> },
        ],
      },
    ]),
  );
  return (
    <TenantSiteProvider hostname={hostname} baseDomains={baseDomains}>
      <PortalColorScope>
        <RouterProvider router={router} />
      </PortalColorScope>
    </TenantSiteProvider>
  );
}
