import { TableRow } from '@/shared/ui/TableRow';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { rows, text, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyBlock,
  FormDialog,
  Icon,
  PageHeader,
} from '@/shared/ui';
import { ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import {
  ClearFiltersButton,
  FilterSelect,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
  RowIconButton,
  SearchInput,
  StatusSwitch,
  LIST_SCROLL,
} from '@/shared/ui/ListToolbar';
import type { RequestContext } from '@/core/api';
import { catalogApi } from '../api/companyApi';

const fieldClass =
  'min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 hover:border-slate-300 shadow-xs transition-all duration-150 disabled:bg-slate-50 disabled:text-slate-400';
const errors: Record<string, string> = {
  INDUSTRY_VERSION_CONFLICT: 'Ngành nghề đã thay đổi. Vui lòng kiểm tra lại trước khi thao tác.',
  INDUSTRY_CODE_EXISTS: 'Mã ngành đã tồn tại.',
  INDUSTRY_CODE_IMMUTABLE: 'Không thể đổi mã ngành đã tạo.',
  INDUSTRY_IN_USE: 'Ngành đã được doanh nghiệp sử dụng. Bạn có thể ngừng sử dụng ngành này.',
  INDUSTRY_NOT_FOUND: 'Ngành nghề không còn tồn tại.',
  INVALID_INDUSTRY: 'Kiểm tra mã ngành và tên ngành.',
};

export function IndustryCatalogPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<Row | null | undefined>();
  const [deleting, setDeleting] = useState<Row | null>(null);
  const debouncedSearch = useDebounce(search);
  const query = { search: debouncedSearch || null, status: status || null, page, pageSize };
  const resource = useResource<Row>((signal) => catalogApi.industries(query, signal), [query]);
  const [error, setError] = useState('');

  const items = resource.data ? rows(resource.data.items) : [];
  const totalCount = Number(resource.data?.total ?? 0);

  async function write(operation: (context: RequestContext) => Promise<unknown>) {
    setError('');
    const result = await resource.mutate(operation);
    if (result.status === 'error') {
      const code = text(result.error as Row, 'code');
      if (code === 'INDUSTRY_VERSION_CONFLICT' || code === 'INDUSTRY_NOT_FOUND') {
        setEditing(undefined);
        setDeleting(null);
        resource.reload();
      }
      setError(errors[code] ?? 'Chưa lưu được thay đổi. Tải lại danh sách rồi thử lại.');
    }
    return result;
  }

  return (
    <ManagementWorkspace
      category="Danh mục dùng chung"
      icon="platform"
      header={
        <PageHeader
          title="Ngành nghề"
          meta={
            resource.data ? (
              <span className="rounded-full bg-primary-subtle px-2 text-xs leading-[18px] font-semibold text-primary">
                {totalCount.toLocaleString('vi-VN')}
              </span>
            ) : null
          }
          description="Ngành nghề dùng chung cho hồ sơ doanh nghiệp trên toàn nền tảng."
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
            <FormDialog
              open
              title={editing ? 'Sửa thông tin ngành nghề' : 'Thêm ngành nghề mới'}
              busy={resource.busy}
              onClose={() => setEditing(undefined)}
            >
              {error ? <Alert tone="danger">{error}</Alert> : null}
              <ResourceFeedback {...resource} />
              <IndustryEditor
                item={editing}
                busy={!resource.writable}
                onSave={async (body) => {
                  const result = await write((context) =>
                    catalogApi.saveIndustry(editing?.industryId, body, context),
                  );
                  if (result.status === 'success') setEditing(undefined);
                }}
              />
            </FormDialog>
          ) : null}
          <ConfirmDialog
            open={!!deleting}
            title={deleting ? `Xóa ngành nghề “${text(deleting, 'name')}”?` : 'Xóa ngành nghề?'}
            description={
              deleting ? (
                <div className="space-y-3 text-sm text-slate-600">
                  <p>
                    Bạn có chắc chắn muốn xóa ngành nghề{' '}
                    <strong className="font-semibold text-slate-900">
                      {text(deleting, 'name')}
                    </strong>{' '}
                    (mã:{' '}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                      {text(deleting, 'code')}
                    </code>
                    ) khỏi danh mục hệ thống?
                  </p>
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                    Lưu ý: Ngành nghề đã được doanh nghiệp sử dụng sẽ không thể xóa. Bạn có thể chọn
                    ngừng sử dụng thay vì xóa.
                  </p>
                </div>
              ) : null
            }
            confirmLabel="Xóa ngành"
            confirmVariant="danger"
            busy={resource.busy}
            onCancel={() => setDeleting(null)}
            onConfirm={() => {
              if (!deleting) return;
              void write((context) =>
                catalogApi.deleteIndustry(deleting.industryId, text(deleting, 'version'), context),
              ).then((result) => {
                if (result.status === 'success') setDeleting(null);
              });
            }}
          />
        </>
      }
    >
      <ListPanel label="Danh sách ngành nghề">
        <ListToolbar>
          <SearchInput
            label="Tìm ngành nghề"
            placeholder="Tên hoặc mã ngành"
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
          {search || status ? (
            <ClearFiltersButton
              onClick={() => {
                setSearch('');
                setStatus('');
                setPage(1);
              }}
            />
          ) : null}
          {/* The page action sits with the list it adds to. */}
          <div className="ml-auto">
            <Button
              variant="primary"
              disabled={!resource.writable}
              onClick={() => {
                setEditing(null);
                setError('');
              }}
            >
              <Icon name="plus" className="h-4 w-4" />
              Thêm ngành nghề
            </Button>
          </div>
        </ListToolbar>

        {!resource.loading && items.length === 0 ? (
          <div className="p-8">
            <EmptyBlock
              icon="business"
              title="Chưa có ngành nghề phù hợp"
              description="Không có ngành nghề nào khớp với tìm kiếm hoặc bộ lọc đã chọn."
            />
          </div>
        ) : (
          <div className={LIST_SCROLL}>
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="sr-only">Danh sách ngành nghề</caption>
              <thead>
                <tr>
                  <th scope="col" className={LIST_TH}>
                    Ngành nghề
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Mã ngành
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Đang dùng
                  </th>
                  <th scope="col" className={`${LIST_TH} w-24`}>
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const iId = text(item, 'industryId');
                  const iName = text(item, 'name');
                  const iCode = text(item, 'code');
                  const isActive = item.status === 'ACTIVE';

                  return (
                    <TableRow
                      key={iId}
                      onOpen={
                        resource.writable
                          ? () => {
                              setEditing(item);
                              setError('');
                            }
                          : undefined
                      }
                    >
                      <td className={`${LIST_TD} font-semibold`}>
                        <span className={isActive ? '' : 'text-fg-muted'}>{iName}</span>
                      </td>
                      <td className={`${LIST_TD} font-mono text-xs text-fg-secondary`}>{iCode}</td>
                      <td className={LIST_TD}>
                        <StatusSwitch
                          checked={isActive}
                          label={`Đang dùng: ${iName}`}
                          disabled={!resource.writable}
                          onChange={() =>
                            void write((context) =>
                              catalogApi.saveIndustry(
                                item.industryId,
                                {
                                  code: item.code,
                                  name: item.name,
                                  version: item.version,
                                  status: isActive ? 'INACTIVE' : 'ACTIVE',
                                },
                                context,
                              ),
                            )
                          }
                        />
                      </td>
                      <td className={`${LIST_TD} py-1.5 text-right whitespace-nowrap`}>
                        <RowIconButton
                          icon="edit"
                          label={`Sửa ${iName}`}
                          disabled={!resource.writable}
                          onClick={() => {
                            setEditing(item);
                            setError('');
                          }}
                        />
                        <RowIconButton
                          icon="trash"
                          tone="danger"
                          label={`Xóa ${iName}`}
                          disabled={!resource.writable}
                          onClick={() => {
                            setError('');
                            setDeleting(item);
                          }}
                        />
                      </td>
                    </TableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4">
          <PageControls
            page={page}
            pageSize={pageSize}
            onPageSize={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            total={totalCount}
            onPage={setPage}
            disabled={resource.loading || resource.busy}
          />
        </div>
      </ListPanel>
    </ManagementWorkspace>
  );
}

function IndustryEditor({
  item,
  busy,
  onSave,
}: {
  item: Row | null;
  busy: boolean;
  onSave: (body: Row) => Promise<void>;
}) {
  const [code, setCode] = useState(text(item ?? {}, 'code'));
  const [name, setName] = useState(text(item ?? {}, 'name'));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          code,
          name,
          status: item?.status ?? 'ACTIVE',
          version: item?.version,
        });
      }}
    >
      <label className="block text-xs font-semibold text-slate-700 space-y-1.5">
        <span>Mã ngành</span>
        <input
          className={fieldClass}
          required
          pattern="[A-Za-z0-9_.\-]+"
          maxLength={80}
          value={code}
          disabled={busy || !!item}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <label className="block text-xs font-semibold text-slate-700 space-y-1.5">
        <span>Tên ngành nghề</span>
        <input
          className={fieldClass}
          required
          maxLength={200}
          value={name}
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <Button type="submit" disabled={busy || !name.trim() || !code.trim()}>
        Lưu ngành nghề
      </Button>
    </form>
  );
}
