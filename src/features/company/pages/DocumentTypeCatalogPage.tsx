import { ManagementWorkspace, ManagementGuide } from '@/shared/ui/ManagementWorkspace';
import { useState, type FormEvent } from 'react';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  CheckboxField,
  Button,
  ConfirmDialog,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import {
  DOCUMENT_TYPES_ADMIN as path,
  documentTypeErrors,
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
  const resource = useResource<Page>(path, { page, pageSize: 20, search, status: status || null });
  const [editing, setEditing] = useState<RegistrationDocumentType | null | undefined>();
  const [deleting, setDeleting] = useState<RegistrationDocumentType>();
  const [error, setError] = useState('');
  return (
    <ManagementWorkspace
      category="Hồ sơ pháp lý doanh nghiệp"
      icon="shield"
      header={
        <>
          <PageHeader
            title="Loại giấy tờ doanh nghiệp"
            description="Danh mục dùng khi doanh nghiệp tải giấy tờ đăng ký. Tên loại được hiển thị thống nhất trên hồ sơ của SA, hiệp hội và doanh nghiệp."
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
            <div className="grid gap-4 sm:grid-cols-2">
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
            </div>
          </Panel>
        </>
      }
      aside={
        <>
          <ManagementGuide title="Quy định giấy tờ">
            Cấu hình loại giấy tờ và yêu cầu bắt buộc trước khi doanh nghiệp nộp hồ sơ. Giấy tờ đã
            sử dụng vẫn được bảo toàn trong các hồ sơ cũ.
          </ManagementGuide>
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
                const result = await resource.mutate(
                  path + (editing ? '/' + editing.documentTypeId : ''),
                  values,
                  editing ? 'PUT' : 'POST',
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
                .mutate(
                  path + '/' + deleting.documentTypeId,
                  { version: deleting.version },
                  'DELETE',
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
      <ul className="space-y-3">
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
                  {item.isRequired ? <StatusBadge tone="info" label="Bắt buộc" /> : null}
                </div>
                {item.description ? (
                  <p className="mt-2 text-body text-fg-secondary">{item.description}</p>
                ) : null}
                {item.isRequired ? (
                  <p className="mt-2 text-caption text-fg-muted">
                    {item.isSystemRequired
                      ? 'Giấy đăng ký doanh nghiệp luôn bắt buộc; có thể sửa tên và mô tả.'
                      : 'Doanh nghiệp phải tải loại giấy tờ này. Bỏ bắt buộc trong Chỉnh sửa nếu không còn yêu cầu.'}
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
                {!item.isRequired ? (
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
  const [required, setRequired] = useState(item?.isRequired ?? false);
  const [invalid, setInvalid] = useState('');
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!name.trim()) {
      setInvalid('Nhập tên loại giấy tờ.');
      return;
    }
    void onSave({
      name: name.trim(),
      description: description.trim() || null,
      status,
      isRequired: required,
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
        <CheckboxField
          label="Bắt buộc khi nộp hồ sơ"
          checked={required}
          disabled={busy || item?.isSystemRequired === true}
          onChange={(value) => {
            setRequired(value);
            if (value) setStatus('ACTIVE');
          }}
          description={
            item?.isSystemRequired
              ? 'Giấy đăng ký doanh nghiệp luôn bắt buộc.'
              : 'Doanh nghiệp phải tải ít nhất một tệp thuộc loại này trước khi tiếp tục và gửi hồ sơ.'
          }
        />
        {!item?.isSystemRequired ? (
          <SelectField
            label="Sử dụng"
            value={status}
            disabled={busy || required}
            options={[
              { value: 'ACTIVE', label: 'Đang sử dụng' },
              { value: 'INACTIVE', label: 'Ngừng sử dụng' },
            ]}
            onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
          />
        ) : null}
        <p className="text-caption text-fg-muted">
          Mã loại được hệ thống tạo tự động. Ngừng sử dụng chỉ ảnh hưởng lần tải mới.
        </p>
      </div>
    </ConfirmDialog>
  );
}
