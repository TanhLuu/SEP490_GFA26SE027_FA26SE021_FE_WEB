import { Alert } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import type { useScopedAuthority } from '../hooks/useScopedAuthority';

export function ScopeAuthorityStatus({
  authority,
}: {
  authority: ReturnType<typeof useScopedAuthority>;
}) {
  return (
    <>
      <ResourceStatus {...authority} />
      {authority.status === 'success' && !authority.verified ? (
        <Alert tone="danger">IAM không xác nhận quyền quản trị tại phạm vi này.</Alert>
      ) : null}
    </>
  );
}
