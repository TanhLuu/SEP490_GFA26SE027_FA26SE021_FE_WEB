import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useState } from 'react';
import { Alert } from '@/shared/ui';
import {
  ConfirmOperation,
  DataForm,
  Facts,
  Panel,
  Pagination,
  ResourceStatus,
} from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import type { ServerPage } from '@/shared/types/serverRecords';
import {
  iam,
  readIam,
  scopeQuery,
  liveAuthority,
  provenAuthority,
  type Assignment,
  type Role,
  type Scope,
} from '../api/governanceApi';
import { ScopeSelector, ScopeAuthorityStatus } from '../components/ScopeSelector';
import { CustomGrantForm } from '../components/CustomGrantForm';
import { governanceError } from '../model/governanceErrors';
export function AssignmentPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Gán quyền theo phạm vi</h1>
      <ScopeSelector types={['PLATFORM', 'TENANT', 'UNIT', 'COMPANY']}>
        {(scope) => <Assignments key={`${scope.type}.${scope.id}`} scope={scope} />}
      </ScopeSelector>
    </div>
  );
}
function Assignments({ scope }: { scope: Scope }) {
  const authority = useScopedAuthority(scope);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [filters, setFilters] = useState<Record<string, string | number | null>>({});
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} />
      <DataForm
        busy={false}
        label="Lọc danh sách"
        fields={[
          { key: 'accountId', label: 'Account ID', kind: 'guid' },
          { key: 'roleId', label: 'Role ID', kind: 'guid' },
          {
            key: 'status',
            label: 'Trạng thái',
            options: { ACTIVE: 'ACTIVE', REVOKED: 'REVOKED', EXPIRED: 'EXPIRED' },
          },
        ]}
        onSave={async (v) => {
          setFilters(v);
          setPage(1);
        }}
      />
      {authority.allows('iam.role_assignments.read') ? (
        <AssignmentRows
          key={JSON.stringify({ page, size, filters })}
          scope={scope}
          page={page}
          size={size}
          filters={filters}
          onPage={setPage}
          onSize={(n) => {
            setSize(n);
            setPage(1);
          }}
          canManage={authority.allows('iam.role_assignments.manage')}
        />
      ) : (
        <Alert>Không có quyền đọc các assignment tại phạm vi này.</Alert>
      )}
    </div>
  );
}
function AssignmentRows({
  scope,
  page,
  size,
  filters,
  onPage,
  onSize,
  canManage,
}: {
  scope: Scope;
  page: number;
  size: number;
  filters: Record<string, string | number | null>;
  onPage: (n: number) => void;
  onSize: (n: number) => void;
  canManage: boolean;
}) {
  const resource = useManagedResource(async (signal) => {
    const list = await readIam<ServerPage<Assignment>>('role-assignments', signal, {
      ...scopeQuery(scope),
      ...filters,
      page,
      pageSize: size,
    });
    const ids = [...new Set(list.items.map((a) => a.roleId))];
    const roles = await Promise.all(
      ids.map(async (id) => {
        const role = await readIam<Role>(`roles/${id}`, signal);
        const owner: Scope = { type: role.ownerScopeType, id: role.ownerScopeId };
        const authority = await liveAuthority(owner, signal);
        return {
          ...role,
          canRevoke:
            provenAuthority(authority, owner) &&
            authority.permissions.includes('iam.role_assignments.manage'),
        };
      }),
    );
    return { list, roles };
  });
  return (
    <div className="space-y-4">
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {canManage ? (
        <CustomGrantForm scope={scope} writable={resource.writable} mutate={resource.mutate} />
      ) : (
        <Alert>SYSTEM assignments chỉ xem, không cấp/thu hồi qua luồng public này.</Alert>
      )}
      {resource.data?.list.items.map((a) => {
        const role = resource.data?.roles.find((r) => r.roleId === a.roleId);
        return (
          <Panel key={a.assignmentId} title={role?.name ?? a.roleId}>
            <Facts
              values={{
                'Assignment ID': a.assignmentId,
                'Account ID': a.accountId,
                'Role ID': a.roleId,
                'Loại role': role?.roleType,
                'Phạm vi': a.targetScopeType,
                'Scope ID': a.targetScopeId,
                'Trạng thái': a.status,
                Nguồn: a.grantSourceType,
                'Có hiệu lực': a.effectiveFrom,
                'Hết hạn': a.expiresAt,
                'Thu hồi lúc': a.revokedAt,
                'Người thu hồi': a.revokedByAccountId,
                'Lý do': a.revokeReason,
                Version: a.version,
              }}
            />
            {canManage && role?.canRevoke && role.roleType === 'CUSTOM' && a.status === 'ACTIVE' ? (
              <ConfirmOperation
                title={`Thu hồi assignment ${a.assignmentId}`}
                reason
                disabled={!resource.writable}
                busy={resource.busy}
                onConfirm={async (reason) =>
                  (
                    await resource.mutate(iam(`role-assignments/${a.assignmentId}/revoke`), {
                      method: 'POST',
                      body: { version: a.version, reason },
                    })
                  ).status === 'success'
                }
              />
            ) : null}
          </Panel>
        );
      })}
      {resource.data && !resource.data.list.items.length ? (
        <Alert>Không có assignment khớp bộ lọc. Có thể bỏ bộ lọc hoặc chọn phạm vi khác.</Alert>
      ) : null}
      {resource.data ? (
        <Pagination
          page={page}
          size={size}
          total={resource.data.list.total}
          onPage={onPage}
          onSize={onSize}
        />
      ) : null}
    </div>
  );
}
