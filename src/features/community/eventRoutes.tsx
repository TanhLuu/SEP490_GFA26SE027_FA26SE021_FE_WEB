import type { RouteObject } from 'react-router';
import { COMMUNITY_PERMISSIONS as P } from './model/permissions';
import { gated } from './routes';

const admin = () => import('./pages/EventAdminPages');

/** Children of `/association` rendered inside CommunityAuthorityScope (Community owns Event). */
export const eventAssociationRoutes: RouteObject[] = [
  gated('community/events', P.eventRead, async () => (await admin()).EventListPage),
  gated('community/events/new', P.eventManage, async () => (await admin()).EventEditorPage),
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
