import { useAuth } from '@/core/auth';
import { AppError } from '@/core/errors';
import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button } from '@/shared/ui';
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
import { ScopeAuthorityStatus } from '../components/ScopeSelector';
import { CustomGrantForm } from '../components/CustomGrantForm';
import { governanceError } from '../model/governanceErrors';
export function AssignmentPage() {
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !accessContext.scopeId
  )
    return <Alert>Chỉ quản trị hiệp hội được gán quyền cho nhân sự của hiệp hội mình.</Alert>;
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
      <h1 className="text-h1 font-bold text-fg">Gán quyền nhân sự hiệp hội</h1>
      <Link to="/association/access/roles" className="text-primary underline">
        Quản lý vai trò nhân sự
      </Link>
      <AssociationAssignmentScope key={accessContext.scopeId} tenantId={accessContext.scopeId} />
    </div>
  );
}
function AssociationAssignmentScope({ tenantId }: { tenantId: string }) {
  const [scope, setScope] = useState<Scope>({ type: 'TENANT', id: tenantId });
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  return (
    <>
      <DataForm
        label="Chọn phạm vi nhân sự"
        actions={
          <Button
            variant="outline"
            disabled={authority.status === 'loading'}
            onClick={authority.reload}
          >
            Tải lại
          </Button>
        }
        busy={false}
        fields={[
          {
            key: 'unitId',
            label: 'Unit ID trong hiệp hội (để trống cho toàn hiệp hội)',
            kind: 'guid',
          },
        ]}
        onSave={async (values) => {
          setScope(
            values.unitId
              ? { type: 'UNIT', id: String(values.unitId) }
              : { type: 'TENANT', id: tenantId },
          );
          return true;
        }}
      />
      <Assignments key={`${scope.type}.${scope.id}`} scope={scope} authority={authority} />
    </>
  );
}
function Assignments({
  scope,
  authority,
}: {
  scope: Scope;
  authority: ReturnType<typeof useScopedAuthority>;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [filters, setFilters] = useState<Record<string, string | number | null>>({});
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} showReload={false} />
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
        let role: Role;
        try {
          role = await readIam<Role>(`roles/${id}`, signal);
        } catch (error) {
          // SYSTEM definitions or inaccessible roles remain read-only assignment rows.
          // Never require PLATFORM authority to display the tenant's own assignments.
          if (error instanceof AppError && (error.status === 403 || error.status === 404))
            return null;
          throw error;
        }
        if (role.roleType !== 'CUSTOM') return { ...role, canRevoke: false };
        const owner: Scope = { type: role.ownerScopeType, id: role.ownerScopeId };
        const authority = await liveAuthority(owner, signal);
        return {
          ...role,
          canRevoke:
            provenAuthority(authority, owner, 'ASSOCIATION_ADMIN') &&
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
        <CustomGrantForm
          scope={scope}
          authorityRole="ASSOCIATION_ADMIN"
          writable={resource.writable}
          mutate={resource.mutate}
        />
      ) : (
        <Alert>SYSTEM assignments chỉ xem, không cấp/thu hồi qua luồng public này.</Alert>
      )}
      {resource.data?.list.items.map((a) => {
        const role = resource.data?.roles.find((r) => r?.roleId === a.roleId);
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
