import { useState, type FormEvent } from 'react';

import { normalizeError } from '@/core/errors';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog, SelectField, TextField } from '@/shared/ui';

import { staffApi, type Role, type Scope, type StaffAccountResult } from '../api/governanceApi';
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

export function ReinstateForm({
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
