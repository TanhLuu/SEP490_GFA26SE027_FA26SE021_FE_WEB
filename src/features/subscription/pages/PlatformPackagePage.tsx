import { useTenantPermission } from '@/features/tenant/model/useTenantPermission';
import { Alert } from '@/shared/ui';
import { SubscriptionPage } from './SubscriptionPage';

export function PlatformPackagePage() {
  const canRead = useTenantPermission('TENANT_SUBSCRIPTION_READ');
  return canRead ? (
    <SubscriptionPage embedded />
  ) : (
    <Alert>Tài khoản chưa được cấp quyền xem gói nền tảng của hiệp hội.</Alert>
  );
}
