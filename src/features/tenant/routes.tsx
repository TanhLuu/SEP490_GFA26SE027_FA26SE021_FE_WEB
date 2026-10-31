import { Navigate, type RouteObject } from 'react-router';
import { SubscriptionDetailPage } from '@/features/subscription/pages/SubscriptionDetailPage';
import { TenantProfilePage } from './pages/ProfileBrandingPages';
import { TenantSettingsPage } from './pages/SettingsPage';
import { LegalDocumentsPage } from './pages/LegalDocumentsPage';
import {
  TenantSupportDetailPage,
  TenantSupportPage,
  AssociationReceivedSupportPage,
} from './pages/SupportPages';
import { WorkspaceHomePage } from './pages/WorkspaceHomePage';

/** Children of the `/association` area (ASSOCIATION_ADMIN); the app router supplies guard and layout. */
export const tenantWorkspaceRoutes: RouteObject[] = [
  { index: true, element: <WorkspaceHomePage /> },
  { path: 'profile', element: <TenantProfilePage /> },
  { path: 'legal-documents', element: <LegalDocumentsPage /> },
  { path: 'branding', element: <Navigate to="/association/profile" replace /> },
  { path: 'settings', element: <TenantSettingsPage /> },
  { path: 'subscription', element: <Navigate to="/association/billing?tab=platform" replace /> },
  { path: 'subscription/:subscriptionId', element: <SubscriptionDetailPage /> },
  { path: 'usage', element: <Navigate to="/association/billing?tab=platform#usage" replace /> },
  { path: 'support', element: <TenantSupportPage /> },
  { path: 'support/:requestId', element: <TenantSupportDetailPage /> },
  { path: 'support/inbox/:requestId', element: <AssociationReceivedSupportPage /> },
];
