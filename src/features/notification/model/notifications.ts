/** One recipient's in-app notification (Notification service `InAppNotificationView`). */
export interface InAppNotification {
  notificationId: string;
  topicCode: string;
  tenantId: string | null;
  title: string;
  body: string;
  objectType: string | null;
  objectId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface InAppNotificationPage {
  items: InAppNotification[];
  page: number;
  pageSize: number;
  total: number;
  unreadCount: number;
  asOf?: string;
}

/** Hub push: metadata only; clients re-read the inbox over HTTP. */
export const NOTIFICATION_CREATED = 'NotificationCreated';
export const NOTIFICATION_INBOX_CHANGED = 'NotificationInboxChanged';

/**
 * Where a notification leads inside the signed-in Super Admin or association area. Business
 * notifications are read in the mobile app, so they get no Web link.
 */
export function notificationTarget(
  areaRoot: string,
  notification: Pick<InAppNotification, 'objectType' | 'objectId'> &
    Partial<Pick<InAppNotification, 'tenantId'>>,
): string | null {
  const { objectType, objectId } = notification;
  if (!objectId) return null;
  const id = encodeURIComponent(objectId);
  if (objectType === 'VOTING_SESSION' && areaRoot === '/association')
    return `/association/community/voting/${id}`;
  if (objectType === 'ASSOCIATION_SUPPORT_REQUEST')
    return areaRoot === '/association' ? `/association/support/inbox/${id}` : null;
  if (objectType === 'SUPPORT_REQUEST') {
    if (areaRoot === '/admin') return `/admin/support-requests/${id}`;
    if (areaRoot === '/association') return `/association/support/${id}`;
    return null;
  }
  if (areaRoot === '/association' && objectType === 'PLATFORM_SUBSCRIPTION')
    return '/association/subscription';
  if (areaRoot === '/association' && objectType === 'TENANT') return '/association';
  if (areaRoot === '/admin' && objectType === 'TENANT') return `/admin/tenants/${id}?tab=lifecycle`;
  // Legal dossier: the platform opens the association (objectId = tenant); the association its documents.
  if (objectType === 'ASSOCIATION_VERIFICATION') {
    if (areaRoot === '/admin') return `/admin/tenants/${id}?tab=legal`;
    if (areaRoot === '/association') return '/association/legal-documents';
    return '/association-registration';
  }
  // Verified-information change (objectId = tenant): the platform opens its change tab, the association its profile.
  if (objectType === 'TENANT_CHANGE_REQUEST') {
    if (areaRoot === '/admin') return `/admin/tenants/${id}?tab=changes`;
    if (areaRoot === '/association') return '/association/profile';
    return null;
  }
  // Receiving account review: the platform opens its queue, the association its receiving account.
  if (objectType === 'PAYOUT_ACCOUNT') {
    if (areaRoot === '/admin') return '/admin/association-payout-requests';
    if (areaRoot === '/association') return '/association/billing?tab=receiving';
    return null;
  }
  if (areaRoot === '/association' && objectType === 'MEMBER_ENGAGEMENT')
    return '/association/insights/engagement?classification=NEEDS_ATTENTION';
  if (areaRoot === '/association' && objectType === 'MEMBERSHIP_APPLICATION')
    return `/association/membership-applications/${id}`;
  if (areaRoot === '/association' && objectType === 'MEMBERSHIP')
    return `/association/memberships/${id}`;
  return null;
}

/** The role area root (`/association`, `/admin`) of the current path. */
export function areaRootOf(pathname: string): string {
  const first = pathname.split('/')[1];
  return first ? `/${first}` : '';
}
