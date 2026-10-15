import type { RouteObject } from 'react-router';
import { RequireCommunityPermission } from '@/features/community/components/CommunityScopes';
import { INSIGHTS_PERMISSIONS } from './model/contracts';

const reports = () => import('./pages/ReportPages');

/**
 * Children of `/association` inside CommunityAuthorityScope: the IAM-resolved tenant and its live
 * permissions. Insights re-checks the same live authority (and MFA) on every request.
 */
export const insightsAssociationRoutes: RouteObject[] = [
  { path: 'insights', lazy: async () => ({ Component: (await reports()).InsightsDashboardPage }) },
  {
    path: 'insights/reports/:code',
    lazy: async () => ({ Component: (await reports()).InsightsReportPage }),
  },
  {
    path: 'insights/engagement',
    lazy: async () => {
      const { EngagementPage } = await import('./pages/EngagementPage');
      return {
        Component: () => (
          <RequireCommunityPermission permission={INSIGHTS_PERMISSIONS.report}>
            <EngagementPage />
          </RequireCommunityPermission>
        ),
      };
    },
  },
  {
    path: 'insights/audit',
    lazy: async () => {
      const { AuditPage } = await import('./pages/AuditPage');
      return {
        Component: () => (
          <RequireCommunityPermission permission={INSIGHTS_PERMISSIONS.audit}>
            <AuditPage />
          </RequireCommunityPermission>
        ),
      };
    },
  },
];

const admin = () => import('./pages/AdminInsightsPages');

/** Children of `/admin` inside GovernanceLayout (live PLATFORM authority). */
export const insightsAdminRoutes: RouteObject[] = [
  { path: 'insights', lazy: async () => ({ Component: (await admin()).AdminInsightsPage }) },
  { path: 'insights/audit', lazy: async () => ({ Component: (await admin()).AdminAuditPage }) },
  {
    path: 'insights/engagement',
    lazy: async () => ({
      Component: (await import('./pages/AdminEngagementPage')).AdminEngagementPage,
    }),
  },
];
