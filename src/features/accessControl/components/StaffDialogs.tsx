import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { normalizeError } from '@/core/errors';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog, SelectField, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { normalizePhone, PHONE_INPUT_MAX_LENGTH, validatePhone } from '@/shared/validation/phone';

import {
  staffApi,
  type Assignment,
  type Role,
  type Scope,
  type StaffAccountResult,
} from '../api/governanceApi';
import { ROLES_PATH } from '../model/accessPaths';
import { governanceError } from '../model/governanceErrors';
import { type ReinstateTarget } from './StaffDetailDialog';

/** Gives a revoked Staff member a role again; IAM only accepts people who were Staff of this association. */
export function ReinstateDialog({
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
    staffApi.reinstate(target?.accountId ?? '', roleId, scope, { signal }),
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
  submitLabel = 'Cấp lại quyền',
  onCancel,
  onSubmit,
}: {
  initialRoleId: string;
  roles: Role[];
  pending: boolean;
  submitLabel?: string;
  onCancel: () => void;
  onSubmit: (roleId: string) => Promise<string | undefined>;
}) {
  const [roleId, setRoleId] = useState(initialRoleId);
  const [error, setError] = useState<string>();
  return (
    <form
      className="flex flex-col gap-4"
      aria-label={submitLabel}
      onSubmit={(event) => {
        event.preventDefault();
        if (!roleId) return setError('Vui lòng chọn vai trò.');
        void onSubmit(roleId).then(setError);
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {roles.length === 0 ? (
        <Alert>
          Không còn vai trò nào đang sử dụng để chọn. Hãy{' '}
          <Link to={ROLES_PATH} className={TEXT_LINK_CLASS}>
            tạo vai trò mới
          </Link>{' '}
          trước.
        </Alert>
      ) : (
        <SelectField
          label="Vai trò"
          required
          placeholder="Chọn vai trò"
          options={roles.map((role) => ({ value: role.roleId, label: role.name }))}
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
        />
      )}
      <div className="management-form-actions">
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending || roles.length === 0}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function AddStaffDialog({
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
    staffApi.create(body, { signal }),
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
      return setError('Vui lòng nhập họ tên, email và chọn vai trò.');
    const invalidPhone = validatePhone(phone);
    if (invalidPhone) return setError(invalidPhone);
    const outcome = await action.run({
      displayName: name.trim(),
      email: email.trim(),
      phone: normalizePhone(phone) || null,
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
      description="Hệ thống tạo tài khoản và gửi mật khẩu tạm tới email. Ở lần đăng nhập đầu tiên, nhân sự phải đổi mật khẩu rồi thiết lập xác thực hai lớp."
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
            type="tel"
            maxLength={PHONE_INPUT_MAX_LENGTH}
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
        <div className="management-form-actions">
          <Button variant="outline" disabled={action.pending} onClick={close}>
            Hủy
          </Button>
          <Button type="submit" loading={action.pending} disabled={action.pending}>
            Tạo tài khoản
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

/** Moves an active Staff member to another role in one step; the old role ends as the new one starts. */
export function ChangeRoleDialog({
  target,
  scope,
  roles,
  onClose,
  onDone,
}: {
  target: Assignment | undefined;
  scope: Scope;
  roles: Role[];
  onClose: () => void;
  onDone: (name: string, role: string) => void;
}) {
  const action = useSubmitAction((signal, roleId: string) =>
    staffApi.changeRole(
      target?.accountId ?? '',
      target?.assignmentId ?? '',
      roleId,
      target?.version ?? 0,
      scope,
      { signal },
    ),
  );
  const others = roles.filter((role) => role.roleId !== target?.roleId);
  const name = target?.accountName ?? 'nhân sự';
  return (
    <FormDialog
      open={Boolean(target)}
      title="Đổi vai trò"
      description={
        target
          ? `${name} đang giữ vai trò ${target.roleName ?? ''}. Vai trò cũ kết thúc ngay khi vai trò mới có hiệu lực.`
          : undefined
      }
      busy={action.pending}
      onClose={onClose}
    >
      {target ? (
        <ReinstateForm
          key={target.assignmentId}
          initialRoleId=""
          roles={others}
          pending={action.pending}
          submitLabel="Đổi vai trò"
          onCancel={onClose}
          onSubmit={async (roleId) => {
            const outcome = await action.run(roleId);
            if (outcome.status === 'success') {
              onDone(name, others.find((role) => role.roleId === roleId)?.name ?? '');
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

/** Corrects a mistyped e-mail while the temporary password is still in use. */
export function EditEmailDialog({
  target,
  scope,
  onClose,
  onDone,
}: {
  target: Assignment | undefined;
  scope: Scope;
  onClose: () => void;
  onDone: (name: string, result: StaffAccountResult) => void;
}) {
  const action = useSubmitAction((signal, email: string) =>
    staffApi.updateEmail(target?.accountId ?? '', email, scope, { signal }),
  );
  const name = target?.accountName ?? 'nhân sự';
  return (
    <FormDialog
      open={Boolean(target)}
      title="Sửa email"
      description="Chỉ được sửa email khi nhân sự chưa hoàn tất việc đổi mật khẩu lần đầu. Mật khẩu tạm cũ hết hiệu lực; mật khẩu tạm mới được gửi tới email mới."
      busy={action.pending}
      onClose={onClose}
    >
      {target ? (
        <EmailForm
          key={target.accountId}
          pending={action.pending}
          onCancel={onClose}
          onSubmit={async (email) => {
            const outcome = await action.run(email);
            if (outcome.status === 'success') {
              onDone(name, outcome.value);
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

function EmailForm({
  pending,
  onCancel,
  onSubmit,
}: {
  pending: boolean;
  onCancel: () => void;
  onSubmit: (email: string) => Promise<string | undefined>;
}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  return (
    <form
      className="flex flex-col gap-4"
      aria-label="Sửa email"
      onSubmit={(event) => {
        event.preventDefault();
        if (!email.trim()) return setError('Vui lòng nhập email mới.');
        void onSubmit(email.trim()).then(setError);
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <TextField
        label="Email mới"
        type="email"
        required
        maxLength={320}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <div className="management-form-actions">
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending}>
          Lưu và gửi mật khẩu tạm
        </Button>
      </div>
    </form>
  );
}
