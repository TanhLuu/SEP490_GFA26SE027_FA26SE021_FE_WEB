import { Navigate, type RouteObject } from 'react-router';
import { SubscriptionDetailPage } from '@/features/subscription/pages/SubscriptionDetailPage';
import { SubscriptionPage } from '@/features/subscription/pages/SubscriptionPage';
import { TenantProfilePage } from './pages/ProfileBrandingPages';
import { TenantSettingsPage } from './pages/SettingsPage';
import {
  TenantSupportDetailPage,
  TenantSupportPage,
  AssociationReceivedSupportPage,
} from './pages/SupportPages';
import { UsagePage } from './pages/UsagePage';
import { WorkspaceHomePage } from './pages/WorkspaceHomePage';

/** Children of the `/association` area (ASSOCIATION_ADMIN); the app router supplies guard and layout. */
export const tenantWorkspaceRoutes: RouteObject[] = [
  { index: true, element: <WorkspaceHomePage /> },
  { path: 'profile', element: <TenantProfilePage /> },
  { path: 'branding', element: <Navigate to="/association/profile" replace /> },
  { path: 'settings', element: <TenantSettingsPage /> },
  { path: 'subscription', element: <SubscriptionPage /> },
  { path: 'subscription/:subscriptionId', element: <SubscriptionDetailPage /> },
  { path: 'usage', element: <UsagePage /> },
  { path: 'support', element: <TenantSupportPage /> },
  { path: 'support/:requestId', element: <TenantSupportDetailPage /> },
  { path: 'support/inbox/:requestId', element: <AssociationReceivedSupportPage /> },
];
