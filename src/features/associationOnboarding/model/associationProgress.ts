import type { AssociationRegistrationListItem } from '@/features/platform';
import { tenantStatus, subscriptionStatus } from '@/features/platform';

/** Registration ESTABLISHED is allocation history, never authority to enter the workspace. */
export function associationProgress(
  association: Pick<AssociationRegistrationListItem, 'activation' | 'requestedPlanVersion'>,
) {
  const activation = association.activation;
  if (!activation) return { label: 'Chưa có trạng thái kích hoạt', tone: 'neutral' as const };
  if (activation.tenantStatus !== 'PENDING') return tenantStatus(activation.tenantStatus);
  if (!association.requestedPlanVersion) {
    return { label: 'Chờ chọn gói', tone: 'warning' as const };
  }
  if (activation.initialSubscriptionStatus && activation.initialSubscriptionStatus !== 'ACTIVE') {
    return subscriptionStatus(activation.initialSubscriptionStatus);
  }
  return tenantStatus('PENDING');
}
