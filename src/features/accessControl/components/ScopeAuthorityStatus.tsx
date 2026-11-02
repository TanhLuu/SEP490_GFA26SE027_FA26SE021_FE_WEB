import { Alert } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import type { useScopedAuthority } from '../hooks/useScopedAuthority';

export function ScopeAuthorityStatus({
  authority,
  showReload = true,
}: {
  authority: ReturnType<typeof useScopedAuthority>;
  showReload?: boolean;
}) {
  return (
    <>
      <ResourceStatus {...authority} showReload={showReload} />
      {authority.status === 'success' && !authority.verified ? (
        <Alert tone="danger">IAM không xác nhận quyền quản trị tại phạm vi này.</Alert>
      ) : null}
    </>
  );
}
