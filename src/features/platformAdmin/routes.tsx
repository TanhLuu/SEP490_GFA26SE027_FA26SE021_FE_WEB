import type { RouteObject } from 'react-router';
import { AdminHomePage } from './pages/AdminHomePage';
import {
  AiProviderDetailPage,
  AiProvidersPage,
  AiEngagementModelsPage,
  AiStatisticsPage,
  AiTenantStatisticsPage,
  AiPolicyPage,
} from '@/features/aiAdmin';
import { Navigate } from 'react-router';
import { PlansPage } from './pages/PlansPage';
import { SupportDetailPage, SupportQueuePage } from './pages/SupportPages';
import { TenantDetailPage } from './pages/TenantDetailPage';
import { LegalVerificationQueuePage } from './pages/LegalVerificationQueuePage';
import { PayoutRequestsPage } from './pages/PayoutRequestsPage';
import { TenantsPage } from './pages/TenantsPage';

/** Children of the `/admin` area (SUPER_ADMIN); the app router supplies guard and layout. */
export const platformAdminRoutes: RouteObject[] = [
  {
    path: 'finance/transactions',
    element: <Navigate to="/admin/finance/invoices" replace />,
  },
  { index: true, element: <AdminHomePage /> },
  { path: 'ai', element: <Navigate to="/admin/ai/providers" replace /> },
  { path: 'ai/providers', element: <AiProvidersPage /> },
  { path: 'ai/providers/:providerCode', element: <AiProviderDetailPage /> },
  { path: 'ai/models', element: <Navigate to="/admin/ai/providers" replace /> },
  { path: 'ai/policy', element: <AiPolicyPage /> },
  { path: 'ai/statistics', element: <AiStatisticsPage /> },
  { path: 'ai/engagement-models', element: <AiEngagementModelsPage /> },
  { path: 'ai/tenants', element: <Navigate to="/admin/ai/statistics" replace /> },
  { path: 'ai/statistics/:tenantId', element: <AiTenantStatisticsPage /> },
  { path: 'ai/tenants/:tenantId', element: <AiTenantStatisticsPage /> },
  { path: 'association-registrations', element: <Navigate to="/admin/tenants" replace /> },
  { path: 'association-registrations/:id', element: <Navigate to="/admin/tenants" replace /> },
  { path: 'platform/plans', element: <PlansPage /> },
  { path: 'platform/plans/:planId', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'platform/features', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'platform/quotas', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'tenants', element: <TenantsPage /> },
  { path: 'tenants/:tenantId', element: <TenantDetailPage /> },
  { path: 'association-verifications', element: <LegalVerificationQueuePage /> },
  { path: 'association-payout-requests', element: <PayoutRequestsPage /> },
  { path: 'support-requests', element: <SupportQueuePage /> },
  { path: 'support-requests/:id', element: <SupportDetailPage /> },
];
