import type { RouteObject } from 'react-router';
import { AdminHomePage } from './pages/AdminHomePage';
import { AiProvidersPage, AiModelsPage } from '@/features/aiAdmin/pages/AiMetadataPages';
import { AiTenantsPage, AiTenantPage } from '@/features/aiAdmin/pages/AiTenantPages';
import { Navigate } from 'react-router';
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
  { path: 'ai/providers', element: <AiProvidersPage /> },
  { path: 'ai/models', element: <AiModelsPage /> },
  { path: 'ai/tenants', element: <AiTenantsPage /> },
  { path: 'ai/tenants/:tenantId', element: <AiTenantPage /> },
  { path: 'association-registrations', element: <RegistrationQueuePage /> },
  { path: 'association-registrations/:id', element: <RegistrationReviewPage /> },
  { path: 'platform/plans', element: <PlansPage /> },
  { path: 'platform/plans/:planId', element: <PlanVersionsPage /> },
  { path: 'platform/features', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'platform/quotas', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'tenants', element: <TenantsPage /> },
  { path: 'tenants/:tenantId', element: <TenantDetailPage /> },
  { path: 'support-requests', element: <SupportQueuePage /> },
  { path: 'support-requests/:id', element: <SupportDetailPage /> },
];
