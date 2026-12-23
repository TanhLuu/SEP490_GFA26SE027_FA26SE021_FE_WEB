import type { AssociationRegistrationListItem } from '@/features/platform';
import { onboardingStep, tenantStatus } from '@/features/platform';

/** Registration ESTABLISHED is allocation history, never authority to enter the workspace. */
export function associationProgress({
  activation,
}: Pick<AssociationRegistrationListItem, 'activation'>) {
  if (!activation) return { label: 'Chưa có trạng thái kích hoạt', tone: 'neutral' as const };
  const { label, tone } = activation.onboarding
    ? onboardingStep(activation.onboarding)
    : tenantStatus(activation.tenantStatus);
  return { label, tone };
}
