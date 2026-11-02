import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { ServerPage } from '@/shared/types/serverRecords';
import {
  Alert,
  Button,
  EmptyBlock,
  FormDialog,
  PageHeader,
  SelectField,
  StatusBadge,
  TextField,
  type StatusTone,
} from '@/shared/ui';
import { ConfirmOperation, Pagination, ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useScopedAuthority } from '../hooks/useScopedAuthority';
import {
  iam,
  listRoles,
  readIam,
  type Assignment,
  type Role,
  type Scope,
} from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { StaffDetailDialog, type ReinstateTarget } from '../components/StaffDetailDialog';

interface StaffAccountResult {
  accountId: string;
  assignmentId: string;
  emailSent: boolean;
}
const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  REVOKED: { label: 'Đã thu hồi', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'warning' },
};
const STATUS_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'ACTIVE', label: 'Đang hoạt động' },
  { value: 'REVOKED', label: 'Đã thu hồi' },
];

/** `/association/access/staff`: Association Staff accounts and their CUSTOM roles. */
export function StaffPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !accessContext.scopeId
  )
    return <Alert>Chỉ quản trị hiệp hội được quản lý nhân sự của hiệp hội mình.</Alert>;
  return (
    <Staff
      key={accessContext.scopeId}
      embedded={embedded}
      scope={{ type: 'TENANT', id: accessContext.scopeId }}
    />
  );
}

function Staff({ scope, embedded }: { scope: Scope; embedded: boolean }) {
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  const canRead = authority.allows('iam.role_assignments.read');
  const canManage = authority.allows('iam.role_assignments.manage');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<string>();
  const [reinstating, setReinstating] = useState<ReinstateTarget>();
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string }>();
  const roles = useManagedResource((signal) => listRoles(scope, 1, 100, signal));
  // One row per person (their newest role here), current Staff first; revoked Staff stay listed.
  const staff = useManagedResource((signal) =>
    readIam<ServerPage<Assignment>>('staff-accounts', signal, {
      targetScopeType: scope.type,
      targetScopeId: scope.id,
      ...(status ? { status } : {}),
      page,
      pageSize: size,
    }),
  );
  const queryInitialized = useRef(false);
  // useManagedResource intentionally keeps its loader stable for the mount; reload when
  // list-query state changes so status, page, and page-size selections reach the API.
  useEffect(() => {
    if (!queryInitialized.current) {
      queryInitialized.current = true;
      return;
    }
    staff.reload();
    // The reload function is recreated by the hook; query state is the intended trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page, size]);
  const customRoles = (roles.data?.items ?? []).filter((role) => role.roleType === 'CUSTOM');
  const reissue = useSubmitAction((signal, accountId: string) =>
    apiRequest<StaffAccountResult>(iam(`staff-accounts/${accountId}/temporary-password`), {
      method: 'POST',
      body: { targetScopeType: scope.type, targetScopeId: scope.id },
      authenticated: true,
      signal,
    }),
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {embedded ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-body text-fg-secondary">
            Tạo tài khoản, gán vai trò và quản lý quyền truy cập của từng nhân sự.
          </p>
          {canManage ? (
            <Button disabled={!roles.data} onClick={() => setAdding(true)}>
              Thêm nhân sự
            </Button>
          ) : null}
        </div>
      ) : (
        <PageHeader
          title="Nhân sự hiệp hội"
          description="Tạo tài khoản cho nhân sự với vai trò phù hợp. Hệ thống gửi mật khẩu tạm qua email và yêu cầu đổi mật khẩu ở lần đăng nhập đầu tiên."
          actions={
            canManage ? (
              <Button disabled={!roles.data} onClick={() => setAdding(true)}>
                Thêm nhân sự
              </Button>
            ) : undefined
          }
        />
      )}
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {canManage && roles.data && customRoles.length === 0 ? (
        <Alert>
          Hiệp hội chưa có vai trò nhân sự nào.{' '}
          <Link to="/association/access/staff?tab=roles" className="text-primary underline">
            Tạo vai trò
          </Link>{' '}
          trước khi thêm nhân sự.
        </Alert>
      ) : null}
      {!canRead ? (
        authority.status === 'success' ? (
          <Alert>Tài khoản chưa được cấp quyền xem nhân sự của hiệp hội.</Alert>
        ) : null
      ) : (
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          <div className="border-b border-border p-4 sm:p-5">
            <div className="sm:max-w-xs">
              <SelectField
                label="Trạng thái"
                options={STATUS_FILTERS}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <ResourceStatus {...staff} showReload={false} errorMessage={governanceError} />
            {staff.data && staff.data.items.length === 0 ? (
              <EmptyBlock icon="members" title="Chưa có nhân sự nào." />
            ) : null}
          </div>
          <ul className="divide-y divide-border">
            {staff.data?.items.map((a) => {
              const custom = customRoles.some((role) => role.roleId === a.roleId);
              const state = STATUS[a.status] ?? { label: a.status, tone: 'neutral' as StatusTone };
              const active = a.status === 'ACTIVE';
              return (
                <li
                  key={a.assignmentId}
                  className={[
                    'flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5',
                    active ? 'bg-surface' : 'bg-subtle/30',
                  ].join(' ')}
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      className="text-left font-semibold text-fg hover:text-primary hover:underline"
                      onClick={() => setViewing(a.accountId)}
                    >
                      {a.accountName || 'Nhân sự chưa có tên'}
                    </button>
                    <p className="text-body text-fg-secondary">
                      {custom ? a.roleName || 'Vai trò nhân sự' : 'Quản trị hiệp hội'}
                      {active
                        ? a.effectiveFrom
                          ? ` · Từ ${formatDateTime(a.effectiveFrom) ?? ''}`
                          : ''
                        : a.revokedAt
                          ? ` · Thu hồi ${formatDateTime(a.revokedAt) ?? ''}`
                          : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge label={state.label} tone={state.tone} />
                    <Button variant="ghost" onClick={() => setViewing(a.accountId)}>
                      Chi tiết
                    </Button>
                    {canManage && custom && a.status === 'ACTIVE' ? (
                      <>
                        <Button
                          variant="outline"
                          loading={reissue.pending}
                          disabled={reissue.pending}
                          onClick={() =>
                            void reissue.run(a.accountId).then((outcome) =>
                              setNotice(
                                outcome.status === 'success'
                                  ? outcome.value.emailSent
                                    ? {
                                        tone: 'success',
                                        text: `Đã gửi mật khẩu tạm mới cho ${a.accountName ?? 'nhân sự'}.`,
                                      }
                                    : {
                                        tone: 'warning',
                                        text: 'Đã tạo mật khẩu tạm mới nhưng chưa gửi được email. Thử lại sau.',
                                      }
                                  : outcome.status === 'error'
                                    ? {
                                        tone: 'warning',
                                        text: governanceError(normalizeError(outcome.error)),
                                      }
                                    : undefined,
                              ),
                            )
                          }
                        >
                          Gửi lại mật khẩu tạm
                        </Button>
                        <ConfirmOperation
                          title="Thu hồi quyền"
                          description={`${a.accountName ?? 'Nhân sự'} sẽ mất quyền truy cập hiệp hội ngay lập tức.`}
                          reason
                          disabled={!staff.writable}
                          busy={staff.busy}
                          onConfirm={async (reason) => {
                            const outcome = await staff.mutate(
                              iam(`role-assignments/${a.assignmentId}/revoke`),
                              { method: 'POST', body: { version: a.version, reason } },
                            );
                            if (outcome.status !== 'success') return false;
                            setNotice({
                              tone: 'success',
                              text: `Đã thu hồi quyền của ${a.accountName ?? 'nhân sự'}. Người này vẫn ở trong danh sách với trạng thái “Đã thu hồi” và có thể được cấp lại quyền.`,
                            });
                            return true;
                          }}
                        />
                      </>
                    ) : null}
                    {canManage && custom && !active ? (
                      <Button
                        variant="outline"
                        onClick={() =>
                          setReinstating({
                            accountId: a.accountId,
                            name: a.accountName ?? 'nhân sự',
                            roleId: a.roleId,
                          })
                        }
                      >
                        Cấp lại quyền
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {staff.data ? (
            <div className="border-t border-border p-4 sm:p-5">
              <Pagination
                page={page}
                size={size}
                total={staff.data.total}
                onPage={setPage}
                onSize={(n) => {
                  setSize(n);
                  setPage(1);
                }}
              />
            </div>
          ) : null}
        </section>
      )}
      <StaffDetailDialog
        accountId={viewing}
        scope={scope}
        onClose={() => setViewing(undefined)}
        onReinstate={
          canManage
            ? (target) => {
                setViewing(undefined);
                setReinstating(target);
              }
            : undefined
        }
      />
      {canManage ? (
        <ReinstateDialog
          target={reinstating}
          scope={scope}
          roles={customRoles.filter((role) => role.status === 'ACTIVE')}
          onClose={() => setReinstating(undefined)}
          onDone={(name) => {
            setNotice({ tone: 'success', text: `Đã cấp lại quyền cho ${name}.` });
            staff.reload();
          }}
        />
      ) : null}
      {canManage ? (
        <AddStaffDialog
          open={adding}
          scope={scope}
          roles={customRoles.filter((role) => role.status === 'ACTIVE')}
          onClose={() => setAdding(false)}
          onCreated={(result, name) => {
            setNotice(
              result.emailSent
                ? {
                    tone: 'success',
                    text: `Đã tạo tài khoản cho ${name} và gửi mật khẩu tạm qua email.`,
                  }
                : {
                    tone: 'warning',
                    text: `Đã tạo tài khoản cho ${name} nhưng chưa gửi được email. Dùng “Gửi lại mật khẩu tạm”.`,
                  },
            );
            staff.reload();
          }}
        />
      ) : null}
    </div>
  );
}

/** Gives a revoked Staff member a role again; IAM only accepts people who were Staff of this association. */
function ReinstateDialog({
  target,
  scope,
  roles,
  onClose,
  onDone,
}: {
  target: ReinstateTarget | undefined;
  scope: Scope;
  roles: Role[];
  onClose: () => void;
  onDone: (name: string) => void;
}) {
  const action = useSubmitAction((signal, roleId: string) =>
    apiRequest(iam(`staff-accounts/${target?.accountId ?? ''}/reinstate`), {
      method: 'POST',
      body: { roleId, targetScopeType: scope.type, targetScopeId: scope.id },
      authenticated: true,
      signal,
    }),
  );
  return (
    <FormDialog
      open={Boolean(target)}
      title="Cấp lại quyền"
      description={
        target
          ? `${target.name} sẽ vào lại được khu vực hiệp hội với vai trò được chọn, dùng mật khẩu hiện có.`
          : undefined
      }
      busy={action.pending}
      onClose={onClose}
    >
      {target ? (
        <ReinstateForm
          key={target.accountId}
          initialRoleId={roles.some((r) => r.roleId === target.roleId) ? (target.roleId ?? '') : ''}
          roles={roles}
          pending={action.pending}
          onCancel={onClose}
          onSubmit={async (roleId) => {
            const outcome = await action.run(roleId);
            if (outcome.status === 'success') {
              onDone(target.name);
              onClose();
              return undefined;
            }
            return outcome.status === 'error'
              ? governanceError(normalizeError(outcome.error))
              : undefined;
          }}
        />
      ) : null}
    </FormDialog>
  );
}

function ReinstateForm({
  initialRoleId,
  roles,
  pending,
  onCancel,
  onSubmit,
}: {
  initialRoleId: string;
  roles: Role[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (roleId: string) => Promise<string | undefined>;
}) {
  const [roleId, setRoleId] = useState(initialRoleId);
  const [error, setError] = useState<string>();
  return (
    <form
      className="flex flex-col gap-4"
      aria-label="Cấp lại quyền"
      onSubmit={(event) => {
        event.preventDefault();
        if (!roleId) return setError('Chọn vai trò.');
        void onSubmit(roleId).then(setError);
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <SelectField
        label="Vai trò"
        required
        placeholder="Chọn vai trò"
        options={roles.map((role) => ({ value: role.roleId, label: role.name }))}
        value={roleId}
        onChange={(e) => setRoleId(e.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending || roles.length === 0}>
          Cấp lại quyền
        </Button>
      </div>
    </form>
  );
}

function AddStaffDialog({
  open,
  scope,
  roles,
  onClose,
  onCreated,
}: {
  open: boolean;
  scope: Scope;
  roles: Role[];
  onClose: () => void;
  onCreated: (result: StaffAccountResult, name: string) => void;
}) {
  const action = useSubmitAction((signal, body: Record<string, unknown>) =>
    apiRequest<StaffAccountResult>(iam('staff-accounts'), {
      method: 'POST',
      body,
      authenticated: true,
      signal,
    }),
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [error, setError] = useState<string>();
  function close() {
    setName('');
    setEmail('');
    setPhone('');
    setRoleId('');
    setError(undefined);
    onClose();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !roleId)
      return setError('Nhập họ tên, email và chọn vai trò.');
    if (phone.trim() && !/^0[0-9]{9}$/.test(phone.trim()))
      return setError('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.');
    const outcome = await action.run({
      displayName: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      roleId,
      targetScopeType: scope.type,
      targetScopeId: scope.id,
    });
    if (outcome.status === 'success') {
      onCreated(outcome.value, name.trim());
      close();
    } else if (outcome.status === 'error') setError(governanceError(normalizeError(outcome.error)));
  }
  return (
    <FormDialog
      open={open}
      title="Thêm nhân sự"
      description="Hệ thống tạo tài khoản, gửi mật khẩu tạm tới email và bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên."
      busy={action.pending}
      onClose={close}
    >
      <form
        className="flex flex-col gap-4"
        aria-label="Thêm nhân sự"
        onSubmit={(event) => void submit(event)}
      >
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <TextField
          label="Họ tên"
          required
          maxLength={150}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Email"
            type="email"
            required
            maxLength={320}
            hint="Mật khẩu tạm được gửi tới email này."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label="Số điện thoại"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <SelectField
          label="Vai trò"
          required
          placeholder="Chọn vai trò"
          options={roles.map((role) => ({ value: role.roleId, label: role.name }))}
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="ghost" disabled={action.pending} onClick={close}>
            Hủy
          </Button>
          <Button
            type="submit"
            loading={action.pending}
            disabled={action.pending || roles.length === 0}
          >
            Tạo tài khoản
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
