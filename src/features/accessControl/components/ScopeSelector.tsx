import { useState, type ReactNode } from 'react';
import type { ScopeType } from '@/core/permissions';
import { Alert } from '@/shared/ui';
import { DataForm, type FormField } from '@/shared/ui/ManagementControls';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import type { Scope } from '../api/governanceApi';
import { useScopedAuthority } from '../hooks/useScopedAuthority';
export function ScopeSelector({
  types,
  initialType = types[0] ?? 'PLATFORM',
  children,
}: {
  types: ScopeType[];
  initialType?: ScopeType;
  children: (scope: Scope) => ReactNode;
}) {
  const [scope, setScope] = useState<Scope | null>(
    initialType === 'PLATFORM' ? { type: 'PLATFORM', id: null } : null,
  );
  const fields: FormField[] = [
    {
      key: 'type',
      label: 'Loại phạm vi',
      required: true,
      options: Object.fromEntries(types.map((t) => [t, t])),
    },
    { key: 'id', label: 'Mã phạm vi (để trống cho PLATFORM)', kind: 'guid' },
  ];
  return (
    <div className="space-y-5">
      <Alert>
        Chọn phạm vi để tra cứu. Tham chiếu này không cấp quyền và không chuyển vai trò đăng nhập.
      </Alert>
      <DataForm
        fields={fields}
        initial={{ type: initialType }}
        label="Mở phạm vi"
        busy={false}
        validate={(v) =>
          v.type !== 'PLATFORM' && !v.id
            ? 'Nhập mã phạm vi TENANT/UNIT/COMPANY.'
            : v.type === 'PLATFORM' && v.id
              ? 'PLATFORM không có scope ID.'
              : undefined
        }
        onSave={async (v) => {
          setScope({ type: v.type as ScopeType, id: v.id as string | null });
        }}
      />
      {scope ? <div key={`${scope.type}.${scope.id}`}>{children(scope)}</div> : null}
    </div>
  );
}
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
