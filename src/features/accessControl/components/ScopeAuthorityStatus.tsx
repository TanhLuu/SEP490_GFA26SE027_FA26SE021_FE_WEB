import { Alert } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import type { useScopedAuthority } from '../model/useScopedAuthority';

/** Why an access page has nothing to show yet: the right is being checked, the check failed, or it is missing. */
export function ScopeAuthorityStatus({
  authority,
}: {
  authority: ReturnType<typeof useScopedAuthority>;
}) {
  return authority.status === 'success' ? (
    <Alert tone="warning">Tài khoản này không có quyền dùng phần này.</Alert>
  ) : (
    <ResourceStatus {...authority} showReload={Boolean(authority.error)} />
  );
}
