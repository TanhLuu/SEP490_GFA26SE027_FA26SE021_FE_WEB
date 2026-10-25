import type { RouteObject } from 'react-router';
import { AdminHomePage } from './pages/AdminHomePage';
import { AiProviderDetailPage, AiProvidersPage } from '@/features/aiAdmin/pages/AiMetadataPages';
import { AiStatisticsPage, AiTenantStatisticsPage } from '@/features/aiAdmin/pages/AiTenantPages';
import { AiPolicyPage } from '@/features/aiAdmin/pages/AiPolicyPage';
import { Navigate } from 'react-router';
import { PlansPage } from './pages/PlansPage';
import { PlanVersionsPage } from './pages/PlanVersionsPage';
import { SupportDetailPage, SupportQueuePage } from './pages/SupportPages';
import { TenantDetailPage } from './pages/TenantDetailPage';
import { TenantsPage } from './pages/TenantsPage';

/** Children of the `/admin` area (SUPER_ADMIN); the app router supplies guard and layout. */
export const platformAdminRoutes: RouteObject[] = [
  {
    path: 'system-health',
    lazy: async () => ({ Component: (await import('./pages/SystemHealthPage')).SystemHealthPage }),
  },
  {
    path: 'finance/transactions',
    lazy: async () => {
      const { PaymentAdministrationPage } =
        await import('@/features/payment/pages/PaymentAdministrationPages');
      return { Component: () => <PaymentAdministrationPage /> };
    },
  },
  { index: true, element: <AdminHomePage /> },
  { path: 'ai', element: <Navigate to="/admin/ai/providers" replace /> },
  { path: 'ai/providers', element: <AiProvidersPage /> },
  { path: 'ai/providers/:providerCode', element: <AiProviderDetailPage /> },
  { path: 'ai/models', element: <Navigate to="/admin/ai/providers" replace /> },
  { path: 'ai/policy', element: <AiPolicyPage /> },
  { path: 'ai/statistics', element: <AiStatisticsPage /> },
  { path: 'ai/tenants', element: <Navigate to="/admin/ai/statistics" replace /> },
  { path: 'ai/statistics/:tenantId', element: <AiTenantStatisticsPage /> },
  { path: 'ai/tenants/:tenantId', element: <AiTenantStatisticsPage /> },
  { path: 'association-registrations', element: <Navigate to="/admin/tenants" replace /> },
  { path: 'association-registrations/:id', element: <Navigate to="/admin/tenants" replace /> },
  { path: 'platform/plans', element: <PlansPage /> },
  { path: 'platform/plans/:planId', element: <PlanVersionsPage /> },
  { path: 'platform/features', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'platform/quotas', element: <Navigate to="/admin/platform/plans" replace /> },
  { path: 'tenants', element: <TenantsPage /> },
  { path: 'tenants/:tenantId', element: <TenantDetailPage /> },
  { path: 'support-requests', element: <SupportQueuePage /> },
  { path: 'support-requests/:id', element: <SupportDetailPage /> },
];
