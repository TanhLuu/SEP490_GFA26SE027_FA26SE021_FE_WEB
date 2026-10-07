import type { RouteObject } from 'react-router';
import { SubscriptionPage } from '@/features/subscription/pages/SubscriptionPage';
import { TenantBrandingPage, TenantProfilePage } from './pages/ProfileBrandingPages';
import { TenantSettingsPage } from './pages/SettingsPage';
import {
  TenantExportPage,
  TenantSupportDetailPage,
  TenantSupportPage,
} from './pages/SupportExportPages';
import { UsagePage } from './pages/UsagePage';
import { WorkspaceHomePage } from './pages/WorkspaceHomePage';

/** Children of the `/association` area (ASSOCIATION_ADMIN); the app router supplies guard and layout. */
export const tenantWorkspaceRoutes: RouteObject[] = [
  { index: true, element: <WorkspaceHomePage /> },
  { path: 'profile', element: <TenantProfilePage /> },
  { path: 'branding', element: <TenantBrandingPage /> },
  { path: 'settings', element: <TenantSettingsPage /> },
  { path: 'subscription', element: <SubscriptionPage /> },
  { path: 'usage', element: <UsagePage /> },
  { path: 'support', element: <TenantSupportPage /> },
  { path: 'support/:requestId', element: <TenantSupportDetailPage /> },
  { path: 'export', element: <TenantExportPage /> },
];
