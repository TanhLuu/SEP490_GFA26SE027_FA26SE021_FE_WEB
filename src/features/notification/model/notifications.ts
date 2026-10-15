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
  notification: Pick<InAppNotification, 'objectType' | 'objectId'>,
): string | null {
  const { objectType, objectId } = notification;
  if (areaRoot !== '/business' || !objectId) return null;
  const id = encodeURIComponent(objectId);
  switch (objectType) {
    case 'MEMBERSHIP':
      return `/business/memberships/${id}`;
    case 'MEMBERSHIP_APPLICATION':
      return `/business/membership-applications/${id}`;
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
