import { useAuth } from '@/core/auth';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { AssociationOnboardingLayout } from '@/layouts/AssociationOnboardingLayout';
import { BusinessLayout } from '@/layouts/BusinessLayout';
import { ApplicationShell, type AreaNavGroup } from '@/layouts/ApplicationShell';
import { accountPaths } from '../accountPaths';

const ACCOUNT_NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Cài đặt tài khoản',
    icon: 'user',
    items: [
      { to: accountPaths.home, label: 'Hồ sơ', end: true },
      { to: accountPaths.security, label: 'Bảo mật' },
      { to: accountPaths.sessions, label: 'Phiên & thiết bị' },
    ],
  },
];

/**
 * Ensures account self-service pages (`/account/*`) retain the sidebar shell
 * matching the signed-in account's workspace role (SUPER_ADMIN, ASSOCIATION_ADMIN, BUSINESS_OWNER).
 * Unresolved sessions use the dedicated Account application shell.
 */
export function AccountAreaLayout() {
  const { accessContext } = useAuth();

  if (accessContext.status === 'resolved') {
    if (accessContext.role === 'SUPER_ADMIN') {
      return <SuperAdminLayout />;
    }
    if (accessContext.role === 'ASSOCIATION_ADMIN' || accessContext.role === 'CUSTOM') {
      return <AssociationLayout />;
    }
    if (accessContext.role === 'BUSINESS_OWNER') {
      return <BusinessLayout />;
    }
  }

  if (accessContext.status === 'onboarding') {
    if (accessContext.role === 'ASSOCIATION_ADMIN') return <AssociationOnboardingLayout />;
    return (
      <ApplicationShell
        areaLabel="Doanh nghiệp"
        navigation={[
          {
            label: 'Doanh nghiệp',
            icon: 'business',
            items: [
              {
                to: '/business-registration',
                label: 'Hồ sơ doanh nghiệp',
              },
            ],
          },
          ...ACCOUNT_NAVIGATION,
        ]}
      />
    );
  }
  return <ApplicationShell areaLabel="Tài khoản" navigation={ACCOUNT_NAVIGATION} />;
}
