import { ChangePasswordCard } from '../components/ChangePasswordCard';
import { TwoFactorCard } from '../components/TwoFactorCard';

/** `/account/security`: password and two-step verification. */
export function SecurityPage() {
  return (
    <div className="management-account-security grid min-w-0 items-start gap-4 sm:gap-6 lg:grid-cols-2">
      <ChangePasswordCard />
      <TwoFactorCard />
    </div>
  );
}
