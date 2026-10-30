import { useAuth } from '@/core/auth';
import { ApplicationShell, type AreaNavGroup } from './ApplicationShell';
import { AssociationLayout } from './AssociationLayout';

const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Hiệp hội',
    icon: 'association',
    items: [{ to: '/association-registration', label: 'Hiệp hội và gói dịch vụ' }],
  },
];

/** Same sidebar frame for owned onboarding and personal settings; grants no tenant access. */
export function AssociationOnboardingLayout() {
  const { accessContext } = useAuth();
  if (
    accessContext.status === 'resolved' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' || accessContext.role === 'CUSTOM')
  ) {
    return <AssociationLayout />;
  }
  return <ApplicationShell areaLabel="Quản trị hiệp hội" navigation={NAVIGATION} />;
}
