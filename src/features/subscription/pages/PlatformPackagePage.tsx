import { useTenantPermission } from '@/features/tenant/model/useTenantPermission';
import { UsagePage } from '@/features/tenant/pages/UsagePage';
import { SubscriptionPage } from './SubscriptionPage';

export function PlatformPackagePage() {
  const canRead = useTenantPermission('TENANT_SUBSCRIPTION_READ');
  const usage = (
    <section id="usage" className="scroll-mt-6 space-y-4">
      <h2 className="text-h3 font-semibold text-fg">Hạn mức & mức sử dụng</h2>
      <UsagePage embedded />
    </section>
  );
  return canRead ? <SubscriptionPage embedded usageContent={usage} /> : usage;
}
