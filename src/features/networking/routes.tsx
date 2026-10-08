import type { RouteObject } from 'react-router';
import { RequireCommunityPermission } from '@/features/community/components/CommunityScopes';
import { B2B_PERMISSIONS } from './model/b2bPermissions';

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
    'networking',
    async () => (await import('./pages/owner/NetworkingHomePage')).NetworkingHomePage,
  ),
  page('networking/companies', async () => (await discovery()).CompanyDirectoryPage),
  page('networking/companies/:companyId', async () => (await discovery()).CompanyProfilePage),
  page('networking/needs', async () => (await discovery()).NeedDiscoveryPage),
  page('networking/needs/:needId', async () => (await discovery()).NeedDetailPage),
  page('networking/opportunities', async () => (await discovery()).OpportunityDiscoveryPage),
  page(
    'networking/opportunities/:opportunityId',
    async () => (await discovery()).OpportunityDetailPage,
  ),
  page('networking/my-needs', async () => (await needs()).MyNeedsPage),
  page('networking/my-needs/new', async () => (await needs()).NeedEditorPage),
  page('networking/my-needs/:needId', async () => (await needs()).MyNeedDetailPage),
  page('networking/my-needs/:needId/edit', async () => (await needs()).NeedEditorPage),
  page('networking/invitations', async () => (await activity()).InvitationsPage),
  page('networking/saved', async () => (await activity()).SavedItemsPage),
  page('networking/introductions', async () => (await activity()).IntroductionsPage),
  page('networking/history', async () => (await activity()).InteractionHistoryPage),
  page('networking/connections', async () => (await connections()).ConnectionListPage),
  page(
    'networking/connections/:connectionId',
    async () => (await connections()).ConnectionDetailPage,
  ),
  page('networking/meetings', async () => (await meetings()).MeetingListPage),
  page('networking/meetings/:meetingId', async () => (await meetings()).MeetingDetailPage),
  page(
    'networking/cards',
    async () => (await import('./pages/owner/BusinessCardsPage')).BusinessCardsPage,
  ),
];

const trade = () => import('./pages/association/TradeAdminPages');

function gated(
  path: string,
  permission: string,
  load: () => Promise<() => React.ReactElement>,
): RouteObject {
  return {
    path,
    lazy: async () => {
      const Page = await load();
      return {
        Component: () => (
          <RequireCommunityPermission permission={permission}>
            <Page />
          </RequireCommunityPermission>
        ),
      };
    },
  };
}

/** Children of `/association` inside CommunityAuthorityScope (live IAM TENANT permissions). */
export const networkingAssociationRoutes: RouteObject[] = [
  gated(
    'trade/opportunities',
    B2B_PERMISSIONS.opportunity,
    async () => (await trade()).OpportunityManagementPage,
  ),
  gated(
    'trade/opportunities/new',
    B2B_PERMISSIONS.opportunity,
    async () => (await trade()).OpportunityEditorPage,
  ),
  gated(
    'trade/opportunities/:opportunityId',
    B2B_PERMISSIONS.opportunity,
    async () => (await trade()).OpportunityAdminDetailPage,
  ),
  gated(
    'trade/opportunities/:opportunityId/edit',
    B2B_PERMISSIONS.opportunity,
    async () => (await trade()).OpportunityEditorPage,
  ),
  gated(
    'trade/introductions',
    B2B_PERMISSIONS.introduction,
    async () => (await trade()).AssociationIntroductionPage,
  ),
];
