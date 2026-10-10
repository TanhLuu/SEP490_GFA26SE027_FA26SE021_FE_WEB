import { useAuth } from '@/core/auth';
import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert } from '@/shared/ui';
import {
  DataForm,
  Facts,
  Panel,
  Pagination,
  ResourceStatus,
  ConfirmOperation,
} from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import type { ServerPage } from '@/shared/types/serverRecords';
import {
  iam,
  readIam,
  loadCustomDelegation,
  type Invitation,
  type Scope,
} from '@/features/accessControl/api/governanceApi';
import { ScopeAuthorityStatus } from '@/features/accessControl/components/ScopeSelector';
import { CustomGrantForm } from '@/features/accessControl/components/CustomGrantForm';
import { governanceError } from '@/features/accessControl/model/governanceErrors';
export function InvitationListPage() {
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !accessContext.scopeId
  )
    return <Alert>Chỉ quản trị hiệp hội được mời nhân sự của hiệp hội mình.</Alert>;
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Lời mời nhân sự</h1>
      <Alert>
        Lời mời được gửi qua dịch vụ email Notification đã cấu hình. Tạo/gửi lại thành công xác nhận
        lời mời đã được ghi nhận và chuyển đi gửi, không đảm bảo email đã vào hộp thư người nhận.
        Không có link/token trả cho manager.
      </Alert>
      <Link to="/association/access/roles" className="text-primary underline">
        Quản lý vai trò nhân sự
      </Link>
      <AssociationInvitationScope tenantId={accessContext.scopeId} />
    </div>
  );
}
function AssociationInvitationScope({ tenantId }: { tenantId: string }) {
  const [scope, setScope] = useState<Scope>({ type: 'TENANT', id: tenantId });
  return (
    <>
      <DataForm
        label="Chọn phạm vi nhân sự"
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
      <InvitationList key={`${scope.type}.${scope.id}`} scope={scope} />
    </>
  );
}
function InvitationList({ scope }: { scope: Scope }) {
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  const [filters, setFilters] = useState<Record<string, string | number | null>>({});
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} />
      <DataForm
        label="Lọc lời mời"
        busy={false}
        fields={[
          { key: 'inviteeEmail', label: 'Email chính xác', kind: 'email', max: 320 },
          {
            key: 'status',
            label: 'Trạng thái lưu',
            options: {
              PENDING: 'PENDING',
              ACCEPTED: 'ACCEPTED',
              CANCELLED: 'CANCELLED',
              EXPIRED: 'EXPIRED',
            },
          },
        ]}
        onSave={async (v) => {
          setFilters(v);
          setPage(1);
        }}
      />
      {authority.allows('iam.access_invitations.read') ? (
        <InvitationRows
          key={JSON.stringify({ page, size, filters })}
          scope={scope}
          filters={filters}
          page={page}
          size={size}
          onPage={setPage}
          onSize={(n) => {
            setSize(n);
            setPage(1);
          }}
          canCreate={
            authority.allows('iam.access_invitations.manage') &&
            authority.allows('iam.role_assignments.manage')
          }
        />
      ) : (
        <Alert>Không có quyền đọc lời mời trong phạm vi đã chọn.</Alert>
      )}
    </div>
  );
}
function InvitationRows({
  scope,
  filters,
  page,
  size,
  onPage,
  onSize,
  canCreate,
}: {
  scope: Scope;
  filters: Record<string, string | number | null>;
  page: number;
  size: number;
  onPage: (n: number) => void;
  onSize: (n: number) => void;
  canCreate: boolean;
}) {
  const resource = useManagedResource((signal) =>
    readIam<ServerPage<Invitation>>('access-invitations', signal, {
      targetScopeType: scope.type,
      targetScopeId: scope.id,
      ...filters,
      page,
      pageSize: size,
    }),
  );
  return (
    <div className="space-y-4">
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {canCreate ? (
        <CustomGrantForm
          scope={scope}
          invitation
          authorityRole="ASSOCIATION_ADMIN"
          writable={resource.writable}
          mutate={resource.mutate}
        />
      ) : null}
      {resource.data?.items.map((i) => (
        <Panel key={i.invitationId} title={i.inviteeEmail}>
          <Facts
            values={{
              'Invitation ID': i.invitationId,
              'Role ID': i.roleId,
              'Phạm vi': i.targetScopeType,
              'Scope ID': i.targetScopeId,
              'Trạng thái lưu': i.status,
              'Hết hạn': i.expiresAt,
              Version: i.version,
            }}
          />
          <Link
            to={`/association/access/invitations/${i.invitationId}`}
            className="text-primary underline"
          >
            Chi tiết lời mời
          </Link>
        </Panel>
      ))}
      {resource.data && !resource.data.items.length ? (
        <Alert>Không có lời mời khớp bộ lọc tại phạm vi này.</Alert>
      ) : null}
      {resource.data ? (
        <Pagination
          page={page}
          size={size}
          total={resource.data.total}
          onPage={onPage}
          onSize={onSize}
        />
      ) : null}
    </div>
  );
}
export function InvitationDetailPage() {
  const { invitationId = '' } = useParams();
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT'
  )
    return <Alert>Chỉ quản trị hiệp hội được quản lý lời mời nhân sự.</Alert>;
  return <InvitationDetail key={`${accessContext.scopeId}.${invitationId}`} id={invitationId} />;
}
function InvitationDetail({ id }: { id: string }) {
  const resource = useManagedResource((signal) =>
    readIam<Invitation>(`access-invitations/${id}`, signal),
  );
  return (
    <div className="space-y-5">
      <Link className="text-primary underline" to="/association/access/invitations">
        Lời mời nhân sự
      </Link>
      <h1 className="text-h1 font-bold">Chi tiết lời mời</h1>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {resource.data ? (
        <InvitationActions
          key={`${resource.data.invitationId}.${resource.data.version}`}
          invitation={resource.data}
          resource={resource}
        />
      ) : null}
    </div>
  );
}
function InvitationActions({
  invitation: i,
  resource,
}: {
  invitation: Invitation;
  resource: ReturnType<typeof useManagedResource<Invitation>>;
}) {
  const authority = useScopedAuthority(
    { type: i.targetScopeType, id: i.targetScopeId },
    'ASSOCIATION_ADMIN',
  );
  const delegation = useManagedResource((signal) =>
    loadCustomDelegation(
      { type: i.targetScopeType, id: i.targetScopeId },
      i.roleId,
      signal,
      'ASSOCIATION_ADMIN',
    ),
  );
  const navigate = useNavigate();
  return (
    <Panel title={i.inviteeEmail}>
      <ScopeAuthorityStatus authority={authority} />
      <Facts
        values={{
          'Invitation ID': i.invitationId,
          'Người mời': i.inviterAccountId,
          'Role ID': i.roleId,
          'Phạm vi': i.targetScopeType,
          'Scope ID': i.targetScopeId,
          'Trạng thái lưu': i.status,
          'Tạo lúc': i.createdAt,
          'Hết hạn': i.expiresAt,
          'Người nhận': i.acceptedByAccountId,
          'Chấp nhận lúc': i.acceptedAt,
          'Hủy lúc': i.cancelledAt,
          Version: i.version,
        }}
      />
      <Alert>
        Resend tạo invitation mới và hủy bản cũ. Backend kiểm tra cooldown và quyền hiện tại. Email
        delivery chưa được xác nhận.
      </Alert>
      <div className="flex flex-wrap gap-3">
        {authority.allows('iam.access_invitations.manage') && i.status === 'PENDING' ? (
          <ConfirmOperation
            title="Hủy lời mời"
            description={i.inviteeEmail}
            busy={resource.busy}
            disabled={!resource.writable}
            onConfirm={async () =>
              (
                await resource.mutate(iam(`access-invitations/${i.invitationId}/cancel`), {
                  method: 'POST',
                  body: { version: i.version },
                })
              ).status === 'success'
            }
          />
        ) : null}
        {authority.allows('iam.access_invitations.manage') &&
        authority.allows('iam.role_assignments.manage') &&
        ['PENDING', 'EXPIRED'].includes(i.status) &&
        delegation.status === 'success' &&
        delegation.data?.allowed ? (
          <ConfirmOperation
            title="Tạo lại lời mời"
            description={i.inviteeEmail}
            disabled={!resource.writable}
            busy={resource.busy}
            onConfirm={async () => {
              const result = await resource.mutate(
                iam(`access-invitations/${i.invitationId}/resend`),
                { method: 'POST', body: { version: i.version } },
                'Invitation mới đã được tạo; email delivery chưa xác nhận.',
              );
              if (result.status === 'success') {
                const next = result.value as Invitation;
                void navigate(`/association/access/invitations/${next.invitationId}`);
              }
              return result.status === 'success';
            }}
          />
        ) : null}
      </div>
    </Panel>
  );
}
