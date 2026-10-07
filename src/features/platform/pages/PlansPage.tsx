import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import type { CatalogStatus } from '../model/contracts';
import { catalogStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Đang dùng' },
  { value: 'INACTIVE', label: 'Ngừng dùng' },
];

interface AdminPlan {
  planId: string;
  code: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
  createdAt: string;
}

interface PlanForm {
  code: string;
  name: string;
  description: string;
  status: CatalogStatus;
}

function PlanDialog({
  plan,
  busy,
  onCancel,
  onSave,
}: {
  plan: AdminPlan | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (form: PlanForm) => Promise<void>;
}) {
  const [form, setForm] = useState<PlanForm>({
    code: plan?.code ?? '',
    name: plan?.name ?? '',
    description: plan?.description ?? '',
    status: plan?.status ?? 'ACTIVE',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof PlanForm, string>>>({});

  async function save() {
    const next: Partial<Record<keyof PlanForm, string>> = {};
    if (!plan) {
      if (!form.code.trim()) next.code = 'Vui lòng nhập mã gói.';
      else if (form.code.trim().length > 80) next.code = 'Mã gói tối đa 80 ký tự.';
    }
    if (!form.name.trim()) next.name = 'Vui lòng nhập tên gói.';
    else if (form.name.trim().length > 150) next.name = 'Tên gói tối đa 150 ký tự.';
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await onSave(form);
  }

  return (
    <ConfirmDialog
      open
      title={plan ? 'Sửa gói dịch vụ' : 'Thêm gói dịch vụ'}
      description={
        plan
          ? 'Chỉ sửa tên, mô tả và trạng thái của gói. Giá và quyền lợi nằm trong từng phiên bản và không thể sửa.'
          : 'Sau khi tạo gói, hãy tạo phiên bản đầu tiên để khai báo giá, tính năng và hạn mức.'
      }
      confirmLabel={plan ? 'Lưu thay đổi' : 'Tạo gói'}
      confirmVariant="primary"
      busy={busy}
      onCancel={onCancel}
      onConfirm={() => void save()}
    >
      {plan ? (
        <p className="text-body text-fg-secondary">
          Mã gói: <span className="font-mono font-semibold text-fg">{plan.code}</span>
        </p>
      ) : (
        <TextField
          label="Mã gói"
          name="planCode"
          required
          maxLength={80}
          value={form.code}
          onChange={(event) => setForm({ ...form, code: event.target.value })}
          error={errors.code}
          hint="Không thể đổi sau khi tạo."
        />
      )}
      <TextField
        label="Tên gói"
        name="planName"
        required
        maxLength={150}
        value={form.name}
        onChange={(event) => setForm({ ...form, name: event.target.value })}
        error={errors.name}
      />
      <TextAreaField
        label="Mô tả"
        name="planDescription"
        rows={3}
        value={form.description}
        onChange={(event) => setForm({ ...form, description: event.target.value })}
      />
      <SelectField
        label="Trạng thái"
        name="planStatus"
        options={STATUS_OPTIONS}
        value={form.status}
        onChange={(event) => setForm({ ...form, status: event.target.value as CatalogStatus })}
        hint="Gói ngừng dùng không còn hiển thị cho người đăng ký mới."
      />
    </ConfirmDialog>
  );
}

/** `/admin/platform/plans`: plan catalog (versions are managed on each plan page). */
export function PlansPage() {
  const [status, setStatus] = useState('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminPlans((status || undefined) as CatalogStatus | undefined, signal),
    [status],
  );
  const plans = useAsyncResource(loader);
  const action = useResourceAction(plans.reload);
  const [editing, setEditing] = useState<{ plan: AdminPlan | null } | null>(null);

  async function save(form: PlanForm) {
    const body = {
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      status: form.status,
    };
    const plan = editing?.plan;
    const result = await action.execute(
      (signal) =>
        plan
          ? platformApi.updatePlan(plan.planId, body, signal)
          : platformApi.createPlan({ ...body, code: form.code.trim() }, signal),
      {
        success: plan ? 'Đã cập nhật gói dịch vụ.' : 'Đã tạo gói dịch vụ.',
        errors: { conflict: 'Mã gói đã tồn tại hoặc dữ liệu vừa thay đổi.' },
      },
    );
    if (result !== undefined) setEditing(null);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Gói dịch vụ nền tảng"
        description="Mỗi gói có nhiều phiên bản bất biến; hiệp hội đăng ký theo một phiên bản cụ thể."
        actions={<Button onClick={() => setEditing({ plan: null })}>Thêm gói</Button>}
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel
        title="Danh sách gói"
        flush
        actions={
          <div className="w-48">
            <SelectField
              label="Trạng thái"
              name="planStatusFilter"
              placeholder="Tất cả"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            />
          </div>
        }
      >
        {plans.status === 'error' && !plans.data ? (
          <ErrorBlock
            error={plans.error}
            message={platformErrorMessage(plans.error)}
            onRetry={plans.reload}
          />
        ) : !plans.data ? (
          <LoadingBlock />
        ) : plans.data.length === 0 ? (
          <EmptyBlock
            title="Chưa có gói dịch vụ nào"
            description="Tạo gói rồi phát hành phiên bản đầu tiên để hiệp hội có thể đăng ký."
          />
        ) : (
          <DataTable<AdminPlan>
            caption="Gói dịch vụ nền tảng"
            rows={plans.data}
            rowKey={(row) => row.planId}
            columns={[
              {
                header: 'Gói',
                cell: (row) => (
                  <div>
                    <Link
                      to={platformPaths.plan(row.planId)}
                      className="font-semibold text-primary hover:underline"
                    >
                      {row.name}
                    </Link>
                    <p className="font-mono text-caption text-fg-muted">{row.code}</p>
                  </div>
                ),
              },
              {
                header: 'Tạo lúc',
                hideOnMobile: true,
                cell: (row) => formatDateTime(row.createdAt),
              },
              {
                header: 'Trạng thái',
                cell: (row) => <StatusBadge {...catalogStatus(row.status)} />,
              },
              {
                header: 'Thao tác',
                align: 'right',
                cell: (row) => (
                  <Button variant="ghost" onClick={() => setEditing({ plan: row })}>
                    Sửa
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Panel>
      {editing ? (
        <PlanDialog
          plan={editing.plan}
          busy={action.pending}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      ) : null}
    </div>
  );
}
