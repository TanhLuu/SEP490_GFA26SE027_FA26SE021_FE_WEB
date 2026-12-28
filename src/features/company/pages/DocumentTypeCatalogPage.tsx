import { TableRow } from '@/shared/ui/TableRow';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState, type FormEvent } from 'react';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { useDebounce } from '@/shared/hooks/useDebounce';
import {
  Alert,
  CheckboxField,
  Button,
  ConfirmDialog,
  Icon,
  PageHeader,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
  Pagination,
} from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import {
  ClearFiltersButton,
  FilterSelect,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
  RowIconButton,
  SearchInput,
  LIST_SCROLL,
} from '@/shared/ui/ListToolbar';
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
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [audience, setAudience] = useState<DocumentAudience | ''>('');
  const debouncedSearch = useDebounce(search);
  const query = {
    page,
    pageSize,
    search: debouncedSearch,
    status: status || null,
    audience: audience || null,
  };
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
        <PageHeader
          title="Loại giấy tờ"
          description="Giấy tờ doanh nghiệp và hiệp hội nộp khi đăng ký, xác minh hoặc đổi hồ sơ."
          meta={<HelpTooltip />}
        />
      }
      feedback={
        <>
          <ResourceFeedback {...resource} />
          {error ? <Alert tone="danger">{error}</Alert> : null}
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
      <ListPanel label="Danh sách loại giấy tờ">
        <ListToolbar>
          <SearchInput
            label="Tìm loại giấy tờ"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Trạng thái"
            value={status}
            options={[
              ['', 'Tất cả'],
              ['ACTIVE', 'Đang sử dụng'],
              ['INACTIVE', 'Ngừng sử dụng'],
            ]}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Hiện cho"
            value={audience}
            options={[
              ['', 'Tất cả'],
              ['BUSINESS', 'Doanh nghiệp'],
              ['ASSOCIATION', 'Hiệp hội'],
            ]}
            onChange={(value) => {
              setAudience(value as DocumentAudience | '');
              setPage(1);
            }}
          />
          {search || status || audience ? (
            <ClearFiltersButton
              onClick={() => {
                setSearch('');
                setStatus('');
                setAudience('');
                setPage(1);
              }}
            />
          ) : null}
          {/* The page action sits with the list it adds to. */}
          <div className="ml-auto">
            <Button
              disabled={!resource.writable}
              onClick={() => {
                setError('');
                setEditing(null);
              }}
            >
              <Icon name="plus" className="h-4 w-4" />
              Thêm loại giấy tờ
            </Button>
          </div>
        </ListToolbar>
        {resource.data?.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-fg-secondary">
            Chưa có loại giấy tờ phù hợp.
          </p>
        ) : resource.data ? (
          <div className={LIST_SCROLL}>
            <table className="stack-table w-full min-w-[760px] border-collapse text-left">
              <caption className="sr-only">Danh sách loại giấy tờ</caption>
              <thead>
                <tr>
                  <th scope="col" className={LIST_TH}>
                    Loại giấy tờ
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Hiện cho
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Trạng thái
                  </th>
                  <th scope="col" className={`${LIST_TH} w-24`}>
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {resource.data.items.map((item) => (
                  <TableRow
                    key={item.documentTypeId}
                    onOpen={
                      resource.writable
                        ? () => {
                            setError('');
                            setEditing(item);
                          }
                        : undefined
                    }
                  >
                    <td data-label="Loại giấy tờ" className={`${LIST_TD} max-w-md`}>
                      <p className="font-semibold break-words">{item.name}</p>
                      {item.description ? (
                        <p className="mt-0.5 line-clamp-2 text-[13px] text-fg-secondary">
                          {item.description}
                        </p>
                      ) : null}
                    </td>
                    <td data-label="Hiện cho" className={LIST_TD}>
                      <div className="flex flex-wrap gap-1.5">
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
                    </td>
                    <td data-label="Trạng thái" className={LIST_TD}>
                      <StatusBadge
                        tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}
                        label={item.status === 'ACTIVE' ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                      />
                    </td>
                    <td className={`${LIST_TD} py-1.5 text-right whitespace-nowrap`}>
                      <RowIconButton
                        icon="edit"
                        label={`Chỉnh sửa ${item.name}`}
                        disabled={!resource.writable}
                        onClick={() => {
                          setError('');
                          setEditing(item);
                        }}
                      />
                      {!item.isRequired && !item.requiredForAssociation ? (
                        <RowIconButton
                          icon="trash"
                          tone="danger"
                          label={`Xóa ${item.name}`}
                          disabled={!resource.writable}
                          onClick={() => {
                            setError('');
                            setDeleting(item);
                          }}
                        />
                      ) : null}
                    </td>
                  </TableRow>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {resource.data && resource.data.total > 20 ? (
          <Pagination
            page={page}
            totalPages={Math.ceil(resource.data.total / pageSize)}
            totalCount={resource.data.total}
            disabled={resource.loading}
            onPageChange={setPage}
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        ) : null}
      </ListPanel>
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
      setInvalid('Vui lòng nhập tên loại giấy tờ.');
      return;
    }
    if (status === 'ACTIVE' && !forBusiness && !forAssociation) {
      setInvalid('Vui lòng chọn hiện cho Doanh nghiệp, Hiệp hội hoặc cả hai.');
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
      <div className="flex flex-col gap-4">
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
          {forBusiness && required && !item?.isRequired ? (
            <Alert tone="warning">
              Sau khi lưu, mọi doanh nghiệp đang hoạt động còn thiếu loại này sẽ tự động nhận yêu
              cầu nộp trong 14 ngày. Quá hạn hoặc bị từ chối, doanh nghiệp bị tạm đình chỉ. Quy định
              này cũng áp dụng cho các hồ sơ đăng ký mới và đang chờ duyệt.
            </Alert>
          ) : null}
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
          {forAssociation && requiredForAssociation && !item?.requiredForAssociation ? (
            <Alert tone="warning">
              Sau khi lưu, mọi hiệp hội đang hoạt động còn thiếu loại này sẽ tự động nhận yêu cầu
              nộp trong 14 ngày. Quá hạn hoặc bị từ chối, hiệp hội bị tạm đình chỉ. Quy định này
              cũng áp dụng cho các hồ sơ đăng ký mới và đang chờ duyệt.
            </Alert>
          ) : null}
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
