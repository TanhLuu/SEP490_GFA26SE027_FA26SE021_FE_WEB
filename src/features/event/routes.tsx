import type { RouteObject } from 'react-router';
import { COMMUNITY_PERMISSIONS as P } from '@/features/community/model/permissions';
import { gated } from '@/features/community/routes';

const admin = () => import('./pages/EventAdminPages');
const member = () => import('./pages/EventMemberPages');

/** Children of `/association` rendered inside CommunityAuthorityScope (Community owns Event). */
export const eventAssociationRoutes: RouteObject[] = [
  gated('community/events', P.eventRead, async () => (await admin()).EventListPage),
  gated('community/events/new', P.eventManage, async () => (await admin()).EventEditorPage),
  gated(
    'community/events/plan',
    P.eventAiPlan,
    async () => (await import('./pages/EventPlanningPage')).EventPlanningPage,
  ),
  gated('community/events/:eventId', P.eventRead, async () => (await admin()).EventDetailPage),
  gated(
    'community/events/:eventId/edit',
    P.eventManage,
    async () => (await admin()).EventEditorPage,
  ),
  gated(
    'community/events/:eventId/attendees',
    P.eventRead,
    async () => (await admin()).EventAttendeesPage,
  ),
];

/** Children of `/business` rendered inside BusinessCommunityScope. */
export const eventOwnerRoutes: RouteObject[] = [
  {
    path: 'community/events',
    lazy: async () => ({ Component: (await member()).AvailableEventsPage }),
  },
  {
    path: 'community/events/:eventId',
    lazy: async () => ({ Component: (await member()).EventParticipationPage }),
  },
];
