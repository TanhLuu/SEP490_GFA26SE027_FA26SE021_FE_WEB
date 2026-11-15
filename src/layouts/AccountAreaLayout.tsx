import { useAuth } from '@/core/auth';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { AssociationOnboardingLayout } from '@/layouts/AssociationOnboardingLayout';
import { BusinessLayout } from '@/layouts/BusinessLayout';
import { BusinessShell } from '@/layouts/BusinessShell';
import { ApplicationShell } from '@/layouts/ApplicationShell';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

/**
 * Ensures account self-service pages (`/account/*`) retain the workspace shell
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
    return <BusinessShell />;
  }
  return <AccountShell />;
}

/**
 * An account without a workspace (for example the administrator of a closed association) keeps the administration
 * look of the Super Admin and association areas. It has nothing to operate, so the sidebar holds only the brand and the
 * account footer, and there is no notification bell; the account pages carry their own navigation.
 */
function AccountShell() {
  useBodyClass('sa-theme-active');
  return (
    <div className="sa-theme" data-theme="light">
      <ApplicationShell
        areaLabel="Tài khoản"
        tone="admin"
        navigation={[]}
        showHeaderActions={false}
      />
    </div>
  );
}
