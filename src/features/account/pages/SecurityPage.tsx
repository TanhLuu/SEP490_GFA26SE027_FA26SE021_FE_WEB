import { ChangePasswordCard } from '../components/ChangePasswordCard';
import { TwoFactorCard } from '../components/TwoFactorCard';

/** `/account/security`: password and two-step verification. */
export function SecurityPage() {
  return (
    <div className="flex flex-col gap-6">
      <ChangePasswordCard />
      <TwoFactorCard />
    </div>
  );
}
