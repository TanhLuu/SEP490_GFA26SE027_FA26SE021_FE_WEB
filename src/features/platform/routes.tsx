import type { RouteObject } from 'react-router';
import { AdminHomePage } from './pages/AdminHomePage';
import { FeaturesPage, QuotasPage } from './pages/CatalogDefinitionsPages';
import { PlansPage } from './pages/PlansPage';
import { PlanVersionsPage } from './pages/PlanVersionsPage';
import { RegistrationQueuePage } from './pages/RegistrationQueuePage';
import { RegistrationReviewPage } from './pages/RegistrationReviewPage';
import { SupportDetailPage, SupportQueuePage } from './pages/SupportPages';
import { TenantDetailPage } from './pages/TenantDetailPage';
import { TenantsPage } from './pages/TenantsPage';

/** Children of the `/admin` area (SUPER_ADMIN); the app router supplies guard and layout. */
export const platformAdminRoutes: RouteObject[] = [
  { index: true, element: <AdminHomePage /> },
  { path: 'association-registrations', element: <RegistrationQueuePage /> },
  { path: 'association-registrations/:id', element: <RegistrationReviewPage /> },
  { path: 'platform/plans', element: <PlansPage /> },
  { path: 'platform/plans/:planId', element: <PlanVersionsPage /> },
  { path: 'platform/features', element: <FeaturesPage /> },
  { path: 'platform/quotas', element: <QuotasPage /> },
  { path: 'tenants', element: <TenantsPage /> },
  { path: 'tenants/:tenantId', element: <TenantDetailPage /> },
  { path: 'support-requests', element: <SupportQueuePage /> },
  { path: 'support-requests/:id', element: <SupportDetailPage /> },
];
