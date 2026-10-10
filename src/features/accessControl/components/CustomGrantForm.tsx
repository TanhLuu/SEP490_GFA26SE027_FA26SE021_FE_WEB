import { useState } from 'react';
import { Alert } from '@/shared/ui';
import { DataForm, Facts, Panel, ResourceStatus } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { iam, loadCustomDelegation, type GovernanceRole, type Scope } from '../api/governanceApi';
/** Fetch the selected role and live owner authority before enabling any normal grant/invitation. */
export function CustomGrantForm({
  scope,
  invitation = false,
  authorityRole = 'SUPER_ADMIN',
  mutate,
  writable,
}: {
  scope: Scope;
  invitation?: boolean;
  authorityRole?: GovernanceRole;
  mutate: (
    path: string,
    options: Parameters<ReturnType<typeof useManagedResource>['mutate']>[1],
    message?: string,
  ) => Promise<{ status: string; value?: unknown }>;
  writable: boolean;
}) {
  const [roleId, setRoleId] = useState<string>();
  if (!['TENANT', 'UNIT'].includes(scope.type))
    return (
      <Alert>
        Gán thông thường chỉ hỗ trợ CUSTOM role ở TENANT/UNIT. SYSTEM assignments dùng trusted
        provisioning.
      </Alert>
    );
  return (
    <Panel title={invitation ? 'Mời nhân sự' : 'Gán CUSTOM role'}>
      <DataForm
        fields={[{ key: 'roleId', label: 'Role ID cần kiểm tra', kind: 'guid', required: true }]}
        busy={!writable}
        label="Kiểm tra vai trò"
        onSave={async (v) => {
          setRoleId(String(v.roleId));
        }}
      />
      {roleId ? (
        <VerifiedGrant
          key={`${scope.type}.${scope.id}.${roleId}`}
          scope={scope}
          roleId={roleId}
          invitation={invitation}
          authorityRole={authorityRole}
          mutate={mutate}
          writable={writable}
        />
      ) : null}
    </Panel>
  );
}
function VerifiedGrant({
  scope,
  roleId,
  invitation,
  authorityRole,
  mutate,
  writable,
}: {
  scope: Scope;
  roleId: string;
  invitation: boolean;
  authorityRole: GovernanceRole;
  mutate: Parameters<typeof CustomGrantForm>[0]['mutate'];
  writable: boolean;
}) {
  const verification = useManagedResource((signal) => loadCustomDelegation(scope, roleId, signal, authorityRole));
  const data = verification.data;
  const allowed =
    verification.status === 'success' &&
    data?.allowed &&
    (!invitation || data.targetAuthority.permissions.includes('iam.access_invitations.manage'));
  return (
    <div className="space-y-4">
      <ResourceStatus {...verification} />
      {data ? (
        <Facts
          values={{
            'Vai trò': data.role.name,
            Loại: data.role.roleType,
            'Tenant owner': data.role.ownerScopeId,
            'Trạng thái': data.role.status,
          }}
        />
      ) : null}
      {!allowed ? (
        <Alert>
          Chỉ CUSTOM role hoạt động, quyền hợp lệ và live owner authority mới được phép. Backend xác
          minh quan hệ UNIT → TENANT và một vai trò hoạt động toàn hệ thống.
        </Alert>
      ) : (
        <DataForm
          fields={
            invitation
              ? [
                  {
                    key: 'inviteeEmail',
                    label: 'Email người nhận',
                    kind: 'email',
                    required: true,
                    max: 320,
                  },
                ]
              : [
                  {
                    key: 'accountId',
                    label: 'Account ID đang ACTIVE và đã xác minh',
                    kind: 'guid',
                    required: true,
                  },
                  {
                    key: 'effectiveFrom',
                    label: 'Có hiệu lực từ (ISO 8601 với múi giờ)',
                    kind: 'instant',
                  },
                  { key: 'expiresAt', label: 'Hết hạn (ISO 8601 với múi giờ)', kind: 'instant' },
                ]
          }
          busy={!writable}
          label={invitation ? 'Tạo lời mời' : 'Gán quyền'}
          validate={(v) =>
            !invitation &&
            v.expiresAt &&
            Date.parse(String(v.expiresAt)) <=
              Math.max(
                Date.now(),
                v.effectiveFrom ? Date.parse(String(v.effectiveFrom)) : Date.now(),
              )
              ? 'Hết hạn phải sau thời điểm bắt đầu và hiện tại.'
              : undefined
          }
          onSave={async (v) =>
            (
              await mutate(
                iam(invitation ? 'access-invitations' : 'role-assignments'),
                {
                  method: 'POST',
                  body: { ...v, roleId, targetScopeType: scope.type, targetScopeId: scope.id },
                },
                invitation
                  ? 'Lời mời đã được tạo. Trạng thái giao email chưa được xác nhận.'
                  : 'Đã gán CUSTOM role.',
              )
            ).status === 'success'
          }
        />
      )}
    </div>
  );
}
