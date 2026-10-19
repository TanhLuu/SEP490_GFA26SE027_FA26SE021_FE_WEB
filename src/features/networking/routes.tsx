import { Navigate, type RouteObject } from 'react-router';
import { networkingPaths } from './networkingPaths';

const page = (path: string, load: () => Promise<() => React.ReactElement>): RouteObject => ({
  path,
  lazy: async () => ({ Component: await load() }),
});

const discovery = () => import('./pages/owner/DiscoveryPages');
const needs = () => import('./pages/owner/MyNeedsPages');
const activity = () => import('./pages/owner/ActivityPages');
const connections = () => import('./pages/owner/ConnectionPages');
const meetings = () => import('./pages/owner/MeetingPages');

/**
 * Children of `/business` inside BusinessCommunityScope (BUSINESS_OWNER only). Tenant-scoped reads
 * use the association selected among the Company's own memberships; company-scoped calls use the
 * IAM-resolved Company. B2B authorizes every request again.
 */
export const networkingOwnerRoutes: RouteObject[] = [
  page(
    'ai-assistant',
    async () =>
      (await import('@/features/aiAssistant/pages/AiAssistantPage')).BusinessAiAssistantPage,
  ),
  page(
    'networking',
    async () => (await import('./pages/owner/NetworkingHomePage')).NetworkingHomePage,
  ),
  page('networking/companies', async () => (await discovery()).CompanyDirectoryPage),
  page('networking/companies/:companyId', async () => (await discovery()).CompanyProfilePage),
  page('networking/needs', async () => (await discovery()).NeedDiscoveryPage),
  page(
    'networking/needs/for-you',
    async () => (await import('./pages/owner/ForYouPostsPage')).ForYouPostsPage,
  ),
  page('networking/needs/:needId', async () => (await discovery()).NeedDetailPage),
  page('networking/my-needs', async () => (await needs()).MyNeedsPage),
  { path: 'networking/recommendations', element: <Navigate to={networkingPaths.forYou} replace /> },
  page('networking/my-needs/new', async () => (await needs()).NeedEditorPage),
  page('networking/my-needs/:needId', async () => (await needs()).MyNeedDetailPage),
  page('networking/my-needs/:needId/edit', async () => (await needs()).NeedEditorPage),
  page('networking/saved', async () => (await activity()).SavedItemsPage),
  page('networking/introductions', async () => (await activity()).IntroductionsPage),
  page('networking/history', async () => (await activity()).InteractionHistoryPage),
  page('networking/meetings', async () => (await meetings()).MeetingListPage),
  page('networking/meetings/:meetingId', async () => (await meetings()).MeetingDetailPage),
];

export const networkingCompanyRoutes: RouteObject[] = [
  page('networking/connections', async () => (await connections()).ConnectionListPage),
  page(
    'networking/connections/:connectionId',
    async () => (await connections()).ConnectionDetailPage,
  ),

  page(
    'networking/cards',
    async () => (await import('./pages/owner/BusinessCardsPage')).BusinessCardsPage,
  ),
];

export const networkingAdminRoutes: RouteObject[] = [
  page(
    'b2b-post-settings',
    async () => (await import('./pages/admin/PostDisplayPolicyPage')).PostDisplayPolicyPage,
  ),
  page(
    'measurement-units',
    async () => (await import('./pages/admin/MeasurementUnitsPage')).MeasurementUnitsPage,
  ),
];
