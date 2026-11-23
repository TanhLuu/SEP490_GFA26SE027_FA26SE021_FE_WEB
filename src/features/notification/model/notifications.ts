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
}

/** Hub push: metadata only; clients re-read the inbox over HTTP. */
export const NOTIFICATION_CREATED = 'NotificationCreated';

/**
 * Where a notification leads inside the signed-in area. Only Business Owner pages exist for the
 * current topics (membership decisions/renewals and published events); other areas get no link.
 */
export function notificationTarget(
  areaRoot: string,
  notification: Pick<InAppNotification, 'objectType' | 'objectId'> &
    Partial<Pick<InAppNotification, 'tenantId'>>,
): string | null {
  const { objectType, objectId } = notification;
  if (!objectId) return null;
  const id = encodeURIComponent(objectId);
  if (objectType === 'ASSOCIATION_SUPPORT_REQUEST')
    return areaRoot === '/association' ? `/association/support/inbox/${id}` : null;
  if (objectType === 'SUPPORT_REQUEST') {
    if (areaRoot === '/admin') return `/admin/support-requests/${id}`;
    if (areaRoot === '/association') return `/association/support/${id}`;
    if (areaRoot === '/business') return `/business/support/${id}`;
    return null;
  }
  if (areaRoot === '/association' && objectType === 'PLATFORM_SUBSCRIPTION')
    return '/association/subscription';
  if (areaRoot === '/association' && objectType === 'TENANT') return '/association';
  // Legal dossier: the platform opens the association (objectId = tenant); the association its documents.
  if (objectType === 'ASSOCIATION_VERIFICATION') {
    if (areaRoot === '/admin') return `/admin/tenants/${id}?tab=legal`;
    if (areaRoot === '/association') return '/association/legal-documents';
    if (areaRoot !== '/business') return '/association-registration';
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
  if (areaRoot === '/association' && objectType === 'MEMBERSHIP')
    return `/association/memberships/${id}`;
  if (areaRoot !== '/business') return null;
  switch (objectType) {
    case 'B2B_CONNECTION':
      return `/business/networking/connections/${id}`;
    case 'B2B_MEETING':
      return `/business/networking/meetings/${id}`;
    case 'B2B_INTRODUCTION':
      return '/business/networking/introductions';
    case 'COMPANY':
      return '/business/company';
    case 'COMPANY_VERIFICATION':
      return '/business/company?section=verification';
    case 'MEMBERSHIP':
      return `/business/memberships/${id}`;
    case 'MEMBERSHIP_APPLICATION':
      return `/business/membership-applications/${id}`;
    case 'ARTICLE':
      return `/business/community/news/${id}${notification.tenantId ? `?tenantId=${encodeURIComponent(notification.tenantId)}` : ''}`;
    case 'NOTICE':
      return `/business/community/notices/${id}${notification.tenantId ? `?tenantId=${encodeURIComponent(notification.tenantId)}` : ''}`;
    case 'SURVEY':
      return `/business/community/surveys/${id}${notification.tenantId ? `?tenantId=${encodeURIComponent(notification.tenantId)}` : ''}`;
    case 'VOTING_SESSION':
      return `/business/community/voting/${id}${notification.tenantId ? `?tenantId=${encodeURIComponent(notification.tenantId)}` : ''}`;
    case 'EVENT':
      return `/business/community/events/${id}`;
    default:
      return null;
  }
}

/** The role area root (`/business`, `/association`, `/admin`) of the current path. */
export function areaRootOf(pathname: string): string {
  const first = pathname.split('/')[1];
  return first ? `/${first}` : '';
}
