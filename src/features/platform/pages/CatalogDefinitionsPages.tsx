import { useCallback, useState } from 'react';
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
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import type { CatalogStatus, FeatureDefinition, QuotaDefinition } from '../model/contracts';
import { catalogStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Đang dùng' },
  { value: 'INACTIVE', label: 'Ngừng dùng' },
];

interface DefinitionForm {
  code: string;
  name: string;
  unit: string;
  description: string;
  status: CatalogStatus;
}

const EMPTY_FORM: DefinitionForm = {
  code: '',
  name: '',
  unit: '',
  description: '',
  status: 'ACTIVE',
};

function validate(form: DefinitionForm, creating: boolean, withUnit: boolean, codeMax: number) {
  const errors: Partial<Record<keyof DefinitionForm, string>> = {};
  if (creating) {
    if (!form.code.trim()) errors.code = 'Vui lòng nhập mã.';
    else if (form.code.trim().length > codeMax) errors.code = `Mã tối đa ${codeMax} ký tự.`;
  }
  if (!form.name.trim()) errors.name = 'Vui lòng nhập tên.';
  else if (form.name.trim().length > 150) errors.name = 'Tên tối đa 150 ký tự.';
  if (withUnit) {
    if (!form.unit.trim()) errors.unit = 'Vui lòng nhập đơn vị.';
    else if (form.unit.trim().length > 40) errors.unit = 'Đơn vị tối đa 40 ký tự.';
  }
  return errors;
}

interface DefinitionDialogProps {
  open: boolean;
  title: string;
  creating: boolean;
  withUnit: boolean;
  withStatus: boolean;
  codeMax: number;
  initial: DefinitionForm;
  busy: boolean;
  onCancel: () => void;
  onSave: (form: DefinitionForm) => Promise<boolean>;
}

function DefinitionDialog(props: DefinitionDialogProps) {
  const [form, setForm] = useState(props.initial);
  const [errors, setErrors] = useState<Partial<Record<keyof DefinitionForm, string>>>({});
  const set = (field: keyof DefinitionForm, value: string) =>
    setForm((previous) => ({ ...previous, [field]: value }));

  async function save() {
    const next = validate(form, props.creating, props.withUnit, props.codeMax);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await props.onSave(form);
  }

  return (
    <ConfirmDialog
      open={props.open}
      title={props.title}
      confirmLabel={props.creating ? 'Tạo mới' : 'Lưu thay đổi'}
      confirmVariant="primary"
      busy={props.busy}
      onCancel={props.onCancel}
      onConfirm={() => void save()}
    >
      {props.creating ? (
        <TextField
          label="Mã"
          name="code"
          required
          maxLength={props.codeMax}
          value={form.code}
          onChange={(event) => set('code', event.target.value)}
          error={errors.code}
          hint="Không thể đổi sau khi tạo."
        />
      ) : (
        <p className="text-body text-fg-secondary">
          Mã: <span className="font-mono font-semibold text-fg">{form.code}</span>
        </p>
      )}
      <TextField
        label="Tên"
        name="name"
        required
        maxLength={150}
        value={form.name}
        onChange={(event) => set('name', event.target.value)}
        error={errors.name}
      />
      {props.withUnit ? (
        <TextField
          label="Đơn vị"
          name="unit"
          required
          maxLength={40}
          value={form.unit}
          onChange={(event) => set('unit', event.target.value)}
          error={errors.unit}
          hint="Ví dụ: hội viên, sự kiện/tháng, GB."
        />
      ) : null}
      <TextAreaField
        label="Mô tả"
        name="description"
        rows={3}
        value={form.description}
        onChange={(event) => set('description', event.target.value)}
      />
      {props.withStatus ? (
        <SelectField
          label="Trạng thái"
          name="status"
          options={STATUS_OPTIONS}
          value={form.status}
          onChange={(event) => set('status', event.target.value)}
        />
      ) : null}
    </ConfirmDialog>
  );
}

type Editing<T> = { mode: 'create' } | { mode: 'edit'; item: T } | null;

const optionalText = (value: string) => (value.trim() ? value.trim() : null);

/** `/admin/platform/features`: feature definitions referenced by plan versions and overrides. */
export function FeaturesPage() {
  const [status, setStatus] = useState('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.features((status || undefined) as CatalogStatus | undefined, signal),
    [status],
  );
  const features = useAsyncResource(loader);
  const action = useResourceAction(features.reload);
  const [editing, setEditing] = useState<Editing<FeatureDefinition>>(null);

  async function save(form: DefinitionForm) {
    const body = {
      name: form.name.trim(),
      description: optionalText(form.description),
      status: form.status,
    };
    const result = await action.execute(
      (signal) =>
        editing?.mode === 'edit'
          ? platformApi.updateFeature(editing.item.featureId, body, signal)
          : platformApi.createFeature({ ...body, code: form.code.trim() }, signal),
      {
        success: editing?.mode === 'edit' ? 'Đã cập nhật tính năng.' : 'Đã tạo tính năng.',
        errors: { conflict: 'Mã tính năng đã tồn tại hoặc dữ liệu vừa thay đổi.' },
      },
    );
    if (result) setEditing(null);
    return result !== undefined;
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Tính năng nền tảng"
        description="Định nghĩa tính năng dùng trong phiên bản gói và điều chỉnh riêng cho hiệp hội. Phiên bản gói mới chỉ tham chiếu được tính năng đang dùng."
        actions={<Button onClick={() => setEditing({ mode: 'create' })}>Thêm tính năng</Button>}
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel
        title="Danh sách tính năng"
        flush
        actions={
          <div className="w-48">
            <SelectField
              label="Trạng thái"
              name="featureStatus"
              placeholder="Tất cả"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            />
          </div>
        }
      >
        {features.status === 'error' && !features.data ? (
          <ErrorBlock
            error={features.error}
            message={platformErrorMessage(features.error)}
            onRetry={features.reload}
          />
        ) : !features.data ? (
          <LoadingBlock />
        ) : features.data.length === 0 ? (
          <EmptyBlock
            title="Chưa có tính năng nào"
            description="Thêm tính năng để dùng trong phiên bản gói."
          />
        ) : (
          <DataTable<FeatureDefinition>
            caption="Tính năng nền tảng"
            rows={features.data}
            rowKey={(row) => row.featureId}
            columns={[
              {
                header: 'Mã',
                cell: (row) => <span className="font-mono text-caption">{row.code}</span>,
              },
              {
                header: 'Tên',
                cell: (row) => (
                  <div>
                    <p className="font-medium">{row.name}</p>
                    {row.description ? (
                      <p className="text-caption text-fg-secondary">{row.description}</p>
                    ) : null}
                  </div>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (row) => <StatusBadge {...catalogStatus(row.status)} />,
              },
              {
                header: 'Thao tác',
                align: 'right',
                cell: (row) => (
                  <Button variant="ghost" onClick={() => setEditing({ mode: 'edit', item: row })}>
                    Sửa
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Panel>
      {editing ? (
        <DefinitionDialog
          open
          title={editing.mode === 'edit' ? 'Sửa tính năng' : 'Thêm tính năng'}
          creating={editing.mode === 'create'}
          withUnit={false}
          withStatus
          codeMax={120}
          initial={
            editing.mode === 'edit'
              ? {
                  ...EMPTY_FORM,
                  code: editing.item.code,
                  name: editing.item.name,
                  description: editing.item.description ?? '',
                  status: editing.item.status,
                }
              : EMPTY_FORM
          }
          busy={action.pending}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      ) : null}
    </div>
  );
}

/** `/admin/platform/quotas`: quota definitions (limits are set per plan version or override). */
export function QuotasPage() {
  const quotas = useAsyncResource(platformApi.quotas);
  const action = useResourceAction(quotas.reload);
  const [editing, setEditing] = useState<Editing<QuotaDefinition>>(null);

  async function save(form: DefinitionForm) {
    const body = {
      name: form.name.trim(),
      unit: form.unit.trim(),
      description: optionalText(form.description),
    };
    const result = await action.execute(
      (signal) =>
        editing?.mode === 'edit'
          ? platformApi.updateQuota(editing.item.quotaId, body, signal)
          : platformApi.createQuota({ ...body, code: form.code.trim() }, signal),
      {
        success: editing?.mode === 'edit' ? 'Đã cập nhật hạn mức.' : 'Đã tạo hạn mức.',
        errors: { conflict: 'Mã hạn mức đã tồn tại hoặc dữ liệu vừa thay đổi.' },
      },
    );
    if (result) setEditing(null);
    return result !== undefined;
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Hạn mức nền tảng"
        description="Định nghĩa loại hạn mức. Giá trị giới hạn được khai báo trong từng phiên bản gói hoặc điều chỉnh riêng cho hiệp hội."
        actions={<Button onClick={() => setEditing({ mode: 'create' })}>Thêm hạn mức</Button>}
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel title="Danh sách hạn mức" flush>
        {quotas.status === 'error' && !quotas.data ? (
          <ErrorBlock
            error={quotas.error}
            message={platformErrorMessage(quotas.error)}
            onRetry={quotas.reload}
          />
        ) : !quotas.data ? (
          <LoadingBlock />
        ) : quotas.data.length === 0 ? (
          <EmptyBlock
            title="Chưa có hạn mức nào"
            description="Thêm hạn mức để dùng trong phiên bản gói."
          />
        ) : (
          <DataTable<QuotaDefinition>
            caption="Hạn mức nền tảng"
            rows={quotas.data}
            rowKey={(row) => row.quotaId}
            columns={[
              {
                header: 'Mã',
                cell: (row) => <span className="font-mono text-caption">{row.code}</span>,
              },
              {
                header: 'Tên',
                cell: (row) => (
                  <div>
                    <p className="font-medium">{row.name}</p>
                    {row.description ? (
                      <p className="text-caption text-fg-secondary">{row.description}</p>
                    ) : null}
                  </div>
                ),
              },
              { header: 'Đơn vị', cell: (row) => row.unit },
              {
                header: 'Thao tác',
                align: 'right',
                cell: (row) => (
                  <Button variant="ghost" onClick={() => setEditing({ mode: 'edit', item: row })}>
                    Sửa
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Panel>
      {editing ? (
        <DefinitionDialog
          open
          title={editing.mode === 'edit' ? 'Sửa hạn mức' : 'Thêm hạn mức'}
          creating={editing.mode === 'create'}
          withUnit
          withStatus={false}
          codeMax={120}
          initial={
            editing.mode === 'edit'
              ? {
                  ...EMPTY_FORM,
                  code: editing.item.code,
                  name: editing.item.name,
                  unit: editing.item.unit,
                  description: editing.item.description ?? '',
                }
              : EMPTY_FORM
          }
          busy={action.pending}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      ) : null}
    </div>
  );
}
