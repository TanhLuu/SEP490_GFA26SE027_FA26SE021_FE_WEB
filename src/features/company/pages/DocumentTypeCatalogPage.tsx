import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState, type FormEvent } from 'react';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  CheckboxField,
  Button,
  ConfirmDialog,
  Icon,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { catalogApi } from '../api/companyApi';
import {
  documentTypeErrors,
  type DocumentAudience,
  type RegistrationDocumentType,
} from '../model/documentTypes';
interface Page {
  items: RegistrationDocumentType[];
  page: number;
  pageSize: number;
  total: number;
}
export function DocumentTypeCatalogPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [audience, setAudience] = useState<DocumentAudience | ''>('');
  const query = { page, pageSize: 20, search, status: status || null, audience: audience || null };
  const resource = useResource<Page>(
    (signal) => catalogApi.documentTypes<Page>(query, signal),
    [query],
  );
  const [editing, setEditing] = useState<RegistrationDocumentType | null | undefined>();
  const [deleting, setDeleting] = useState<RegistrationDocumentType>();
  const [error, setError] = useState('');
  return (
    <ManagementWorkspace
      category="Hồ sơ pháp lý"
      icon="shield"
      header={
        <>
          <PageHeader
            title="Loại giấy tờ"
            description="Một danh mục dùng chung. Với từng loại, chọn hiện cho doanh nghiệp (hồ sơ đăng ký, xác minh) và/hoặc hiệp hội (hồ sơ pháp lý, yêu cầu thay đổi hồ sơ)."
            meta={<HelpTooltip />}
            actions={
              <Button
                disabled={!resource.writable}
                onClick={() => {
                  setError('');
                  setEditing(null);
                }}
              >
                Thêm loại giấy tờ
              </Button>
            }
          />
        </>
      }
      feedback={
        <>
          <ResourceFeedback {...resource} />
          {error ? <Alert tone="danger">{error}</Alert> : null}
        </>
      }
      toolbar={
        <>
          <Panel>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label="Tìm loại giấy tờ"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              <SelectField
                label="Trạng thái"
                value={status}
                options={[
                  { value: '', label: 'Tất cả' },
                  { value: 'ACTIVE', label: 'Đang sử dụng' },
                  { value: 'INACTIVE', label: 'Ngừng sử dụng' },
                ]}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              />
              <SelectField
                label="Hiện cho"
                value={audience}
                options={[
                  { value: '', label: 'Tất cả đối tượng' },
                  { value: 'BUSINESS', label: 'Doanh nghiệp' },
                  { value: 'ASSOCIATION', label: 'Hiệp hội' },
                ]}
                onChange={(e) => {
                  setAudience(e.target.value as DocumentAudience | '');
                  setPage(1);
                }}
              />
            </div>
          </Panel>
        </>
      }
      dialogs={
        <>
          {editing !== undefined ? (
            <EditForm
              key={editing?.documentTypeId ?? 'new'}
              item={editing}
              busy={resource.busy}
              error={error}
              onCancel={() => setEditing(undefined)}
              onSave={async (values) => {
                const result = await resource.mutate((context) =>
                  catalogApi.saveDocumentType(editing?.documentTypeId, values, context),
                );
                if (result.status === 'success') {
                  setEditing(undefined);
                  setError('');
                } else if (result.status === 'error')
                  setError(
                    documentTypeErrors[normalizeError(result.error).code ?? ''] ??
                      'Chưa lưu được. Tải lại dữ liệu rồi thử lại.',
                  );
              }}
            />
          ) : null}
          <ConfirmDialog
            open={!!deleting}
            title="Xóa loại giấy tờ?"
            description={
              deleting
                ? `Xóa “${deleting.name}” khỏi danh mục. Loại đã gắn với hồ sơ sẽ được giữ lại.`
                : ''
            }
            confirmLabel="Xóa"
            confirmVariant="danger"
            busy={resource.busy}
            onCancel={() => setDeleting(undefined)}
            onConfirm={() => {
              if (!deleting) return;
              void resource
                .mutate((context) =>
                  catalogApi.deleteDocumentType(deleting.documentTypeId, deleting.version, context),
                )
                .then((result) => {
                  if (result.status === 'error')
                    setError(
                      documentTypeErrors[normalizeError(result.error).code ?? ''] ??
                        'Chưa xóa được loại giấy tờ.',
                    );
                  setDeleting(undefined);
                });
            }}
          />
        </>
      }
    >
      {resource.data?.items.length === 0 ? <Panel>Chưa có loại giấy tờ phù hợp.</Panel> : null}
      <ul className="mt-4 space-y-3">
        {resource.data?.items.map((item) => (
          <li key={item.documentTypeId} className="rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-semibold">{item.name}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <StatusBadge
                    tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}
                    label={item.status === 'ACTIVE' ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                  />
                  {item.forBusiness ? (
                    <StatusBadge
                      tone={item.isRequired ? 'info' : 'neutral'}
                      label={item.isRequired ? 'Doanh nghiệp · bắt buộc' : 'Doanh nghiệp'}
                    />
                  ) : null}
                  {item.forAssociation ? (
                    <StatusBadge
                      tone={item.requiredForAssociation ? 'info' : 'neutral'}
                      label={item.requiredForAssociation ? 'Hiệp hội · bắt buộc' : 'Hiệp hội'}
                    />
                  ) : null}
                </div>
                {item.description ? (
                  <p className="mt-2 text-body text-fg-secondary">{item.description}</p>
                ) : null}
                {item.isRequired || item.requiredForAssociation ? (
                  <p className="mt-2 text-caption text-fg-muted">
                    {item.isRequired && item.requiredForAssociation
                      ? 'Doanh nghiệp và hiệp hội'
                      : item.isRequired
                        ? 'Doanh nghiệp'
                        : 'Hiệp hội'}{' '}
                    phải tải loại giấy tờ này. Bỏ bắt buộc trong Chỉnh sửa nếu không còn yêu cầu.
                  </p>
                ) : null}
              </div>
              <div className="flex items-start gap-2">
                <Button
                  variant="outline"
                  disabled={!resource.writable}
                  onClick={() => {
                    setError('');
                    setEditing(item);
                  }}
                >
                  Chỉnh sửa
                </Button>
                {!item.isRequired && !item.requiredForAssociation ? (
                  <Button
                    variant="ghost"
                    disabled={!resource.writable}
                    onClick={() => {
                      setError('');
                      setDeleting(item);
                    }}
                  >
                    Xóa
                  </Button>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {resource.data && resource.data.total > 20 ? (
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={page === 1 || resource.loading}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </Button>
          <span>Trang {page}</span>
          <Button
            variant="outline"
            disabled={page * 20 >= resource.data.total || resource.loading}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
function HelpTooltip() {
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label="Hướng dẫn về loại giấy tờ"
        aria-describedby="document-type-help"
      >
        <Icon name="help" className="h-5 w-5" />
      </button>
      <span
        id="document-type-help"
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-50 mt-2 w-80 rounded-xl border border-border bg-surface p-4 text-left text-sm font-normal leading-relaxed text-fg-secondary opacity-0 shadow-overlay transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:left-1/2 sm:-translate-x-1/2"
      >
        Chọn loại giấy tờ hiện cho doanh nghiệp, hiệp hội hoặc cả hai, và bắt buộc với bên nào. Hiệp
        hội phải được duyệt hồ sơ pháp lý trước khi chọn gói. Giấy tờ đã nộp vẫn giữ trong các hồ sơ
        cũ khi danh mục thay đổi.
      </span>
    </span>
  );
}

function EditForm({
  item,
  busy,
  error,
  onSave,
  onCancel,
}: {
  item: RegistrationDocumentType | null;
  busy: boolean;
  error: string;
  onSave: (values: unknown) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [status, setStatus] = useState(item?.status ?? 'ACTIVE');
  const [forBusiness, setForBusiness] = useState(item?.forBusiness ?? true);
  const [required, setRequired] = useState(item?.isRequired ?? false);
  const [forAssociation, setForAssociation] = useState(item?.forAssociation ?? false);
  const [requiredForAssociation, setRequiredForAssociation] = useState(
    item?.requiredForAssociation ?? false,
  );
  const [invalid, setInvalid] = useState('');
  const anyRequired = (forBusiness && required) || (forAssociation && requiredForAssociation);
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!name.trim()) {
      setInvalid('Nhập tên loại giấy tờ.');
      return;
    }
    if (status === 'ACTIVE' && !forBusiness && !forAssociation) {
      setInvalid('Chọn hiện cho Doanh nghiệp, Hiệp hội hoặc cả hai.');
      return;
    }
    void onSave({
      name: name.trim(),
      description: description.trim() || null,
      status,
      forBusiness,
      isRequired: forBusiness && required,
      forAssociation,
      requiredForAssociation: forAssociation && requiredForAssociation,
      ...(item ? { version: item.version } : {}),
    });
  };
  return (
    <ConfirmDialog
      open
      title={item ? 'Chỉnh sửa loại giấy tờ' : 'Thêm loại giấy tờ'}
      confirmLabel="Lưu"
      confirmVariant="primary"
      busy={busy}
      onConfirm={() => submit()}
      onCancel={onCancel}
    >
      {error || invalid ? <Alert tone="danger">{error || invalid}</Alert> : null}
      <div className="management-content">
        <TextField
          label="Tên loại giấy tờ"
          required
          maxLength={200}
          value={name}
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
        />
        <TextAreaField
          label="Mô tả (không bắt buộc)"
          maxLength={500}
          value={description}
          disabled={busy}
          onChange={(e) => setDescription(e.target.value)}
        />
        <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <legend className="px-1 text-body font-medium text-fg">Doanh nghiệp</legend>
          <CheckboxField
            label="Hiện cho doanh nghiệp"
            checked={forBusiness}
            disabled={busy}
            onChange={(value) => {
              setForBusiness(value);
              if (!value) setRequired(false);
            }}
            description="Dùng trong hồ sơ đăng ký, xác minh lại và yêu cầu thay đổi của doanh nghiệp."
          />
          <CheckboxField
            label="Bắt buộc với doanh nghiệp"
            checked={forBusiness && required}
            disabled={busy || !forBusiness}
            onChange={(value) => {
              setRequired(value);
              if (value) setStatus('ACTIVE');
            }}
            description="Doanh nghiệp phải tải ít nhất một tệp thuộc loại này trước khi gửi hồ sơ."
          />
        </fieldset>
        <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <legend className="px-1 text-body font-medium text-fg">Hiệp hội</legend>
          <CheckboxField
            label="Hiện cho hiệp hội"
            checked={forAssociation}
            disabled={busy}
            onChange={(value) => {
              setForAssociation(value);
              if (!value) setRequiredForAssociation(false);
            }}
            description="Dùng trong hồ sơ pháp lý, xác minh lại và yêu cầu thay đổi hồ sơ của hiệp hội."
          />
          <CheckboxField
            label="Bắt buộc với hiệp hội"
            checked={forAssociation && requiredForAssociation}
            disabled={busy || !forAssociation}
            onChange={(value) => {
              setRequiredForAssociation(value);
              if (value) setStatus('ACTIVE');
            }}
            description="Hiệp hội phải tải loại này trước khi gửi hồ sơ pháp lý; chưa được duyệt thì chưa chọn gói được."
          />
        </fieldset>
        <SelectField
          label="Sử dụng"
          value={status}
          disabled={busy || anyRequired}
          options={[
            { value: 'ACTIVE', label: 'Đang sử dụng' },
            { value: 'INACTIVE', label: 'Ngừng sử dụng' },
          ]}
          onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
        />
        <p className="text-caption text-fg-muted">
          Mã loại được hệ thống tạo tự động. Ngừng sử dụng chỉ ảnh hưởng lần tải mới.
        </p>
      </div>
    </ConfirmDialog>
  );
}
