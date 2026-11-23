import { Navigate, type RouteObject } from 'react-router';
import { TenantProfilePage } from './pages/ProfileBrandingPages';
import { TenantSettingsPage } from './pages/SettingsPage';
import { LegalDocumentsPage } from './pages/LegalDocumentsPage';
import { TenantSupportPage, AssociationReceivedSupportPage } from './pages/SupportPages';

/** Children of the `/association` area (ASSOCIATION_ADMIN); the app router supplies guard and layout. */
export const tenantWorkspaceRoutes: RouteObject[] = [
  { path: 'profile', element: <TenantProfilePage /> },
  { path: 'legal-documents', element: <LegalDocumentsPage /> },
  { path: 'branding', element: <Navigate to="/association/profile" replace /> },
  { path: 'settings', element: <TenantSettingsPage /> },
  // Quotas and usage live in each granted feature's "Xem chi tiết" sheet.
  { path: 'usage', element: <Navigate to="/association/settings" replace /> },
  { path: 'support', element: <TenantSupportPage /> },
  { path: 'support/:requestId', element: <Navigate to="/association/support?tab=sent" replace /> },
  { path: 'support/inbox/:requestId', element: <AssociationReceivedSupportPage /> },
];
