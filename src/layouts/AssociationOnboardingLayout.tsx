import { useAuth } from '@/core/auth';
import { useBodyClass } from '@/shared/hooks/useBodyClass';
import { ApplicationShell, type AreaNavGroup } from './ApplicationShell';
import { AssociationLayout } from './AssociationLayout';
import { ApplicationTreeNavigation } from './ApplicationTreeNavigation';

const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Hiệp hội',
    icon: 'association',
    items: [{ to: '/association-registration', label: 'Hiệp hội và gói dịch vụ' }],
  },
];

/** Before activation the account has no association colours yet: it takes the same green palette as the
 * personal account area (buttons, dialogs), matching the green sidebar of this frame. */
function OnboardingShell() {
  useBodyClass('sa-theme-active');
  return (
    <div className="sa-theme" data-theme="light">
      <OnboardingFrame />
    </div>
  );
}

/** Same sidebar frame for owned onboarding and personal settings; grants no tenant access. */
function OnboardingFrame() {
  const { account } = useAuth();
  const displayName = account?.displayName || 'Tài khoản';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <ApplicationShell
      areaLabel="Quản trị hiệp hội"
      tone="admin"
      navigation={NAVIGATION}
      identity={null}
      homeLinkHref="/"
      accountAvatar={
        <span className="text-sm font-bold text-(--bc-color-sidebar-brand)">
          {initials || 'BC'}
        </span>
      }
      renderSidebarNavigation={({ compact, onExpand, onNavigate }) => (
        <ApplicationTreeNavigation
          areaLabel="Quản trị hiệp hội"
          navigation={NAVIGATION}
          compact={compact}
          onExpand={onExpand}
          onNavigate={onNavigate}
        />
      )}
    />
  );
}

export function AssociationOnboardingLayout() {
  const { accessContext } = useAuth();
  if (
    accessContext.status === 'resolved' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' || accessContext.role === 'CUSTOM')
  ) {
    return <AssociationLayout />;
  }
  return <OnboardingShell />;
}
