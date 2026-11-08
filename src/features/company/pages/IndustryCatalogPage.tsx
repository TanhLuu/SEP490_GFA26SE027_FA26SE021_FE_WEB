import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, EmptyBlock, FormDialog, Icon, PageHeader, StatusBadge } from '@/shared/ui';
import { ResourceFeedback, PageControls, ConfirmAction } from '@/shared/ui/RecordView';
import type { RequestContext } from '@/core/api';
import { catalogApi } from '../api/companyApi';

const fieldClass =
  'min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 hover:border-slate-300 shadow-xs transition-all duration-150 disabled:bg-slate-50 disabled:text-slate-400';
const errors: Record<string, string> = {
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
  const [editing, setEditing] = useState<Row | null | undefined>();
  const query = { search: search || null, status: status || null, page, pageSize: 20 };
  const resource = useResource<Row>((signal) => catalogApi.industries(query, signal), [query]);
  const [error, setError] = useState('');

  const items = resource.data ? rows(resource.data.items) : [];
  const totalCount = Number(resource.data?.total ?? 0);
  const activeCount = items.filter((i) => i.status === 'ACTIVE').length;
  const inactiveCount = items.filter((i) => i.status === 'INACTIVE').length;

  async function write(operation: (context: RequestContext) => Promise<unknown>) {
    setError('');
    const result = await resource.mutate(operation);
    if (result.status === 'error') {
      const code = text(result.error as Row, 'code');
      setError(errors[code] ?? 'Chưa lưu được thay đổi. Tải lại danh sách rồi thử lại.');
    }
    return result;
  }

  return (
    <ManagementWorkspace
      category="Danh mục dùng chung"
      icon="platform"
      header={
        <>
          <PageHeader
            title="Danh mục ngành nghề"
            description="Hệ thống phân loại ngành nghề dùng chung cho doanh nghiệp trên toàn nền tảng BizConnect."
            actions={
              <Button
                variant="primary"
                disabled={!resource.writable}
                onClick={() => {
                  setEditing(null);
                  setError('');
                }}
              >
                <span>Thêm ngành nghề</span>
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
      summary={
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Tổng ngành nghề
              </p>
              <p className="mt-2 text-2xl font-bold text-fg">
                {resource.loading && !resource.data ? '—' : totalCount}
              </p>
              <span className="text-xs text-fg-muted">Đang quản lý trên hệ thống</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider">
                Đang sử dụng
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-600">
                {resource.loading && !resource.data ? '—' : activeCount}
              </p>
              <span className="text-xs text-fg-muted">Khả dụng cho doanh nghiệp</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Ngừng sử dụng
              </p>
              <p className="mt-2 text-2xl font-bold text-fg-secondary">
                {resource.loading && !resource.data ? '—' : inactiveCount}
              </p>
              <span className="text-xs text-fg-muted">Đã tạm ngưng áp dụng</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-blue-600 uppercase tracking-wider">
                Trang hiện tại
              </p>
              <p className="mt-2 text-2xl font-bold text-blue-600">{page}</p>
              <span className="text-xs text-fg-muted">20 ngành nghề/trang</span>
            </div>
          </div>
        </>
      }
      toolbar={
        <>
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-fg-muted">
                  <Icon name="search" className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  className="w-full min-h-11 rounded-lg border border-border bg-page pl-9 pr-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs transition-colors"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm theo tên hoặc mã ngành..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="min-h-11 rounded-lg border border-border bg-page px-3 py-2 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang sử dụng</option>
                  <option value="INACTIVE">Ngừng sử dụng</option>
                </select>

                <Button
                  variant="ghost"
                  onClick={() => {
                    setSearch('');
                    setStatus('');
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </Button>
              </div>
            </div>
          </div>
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
        </>
      }
    >
      <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-title font-semibold text-fg">Danh sách ngành nghề</h2>
          <span className="text-xs text-fg-muted font-medium">Tổng cộng: {totalCount}</span>
        </div>

        {!resource.loading && items.length === 0 ? (
          <div className="p-8">
            <EmptyBlock
              icon="business"
              title="Chưa có ngành nghề phù hợp"
              description="Không tìm thấy ngành nghề nào khớp với từ khóa tìm kiếm hoặc bộ lọc đã chọn."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-subtle text-fg-muted font-semibold text-xs uppercase tracking-wider border-b border-border">
                <tr>
                  <th className="px-5 py-3.5">Tên ngành nghề</th>
                  <th className="px-4 py-3.5">Mã ngành</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => {
                  const iId = text(item, 'industryId');
                  const iName = text(item, 'name');
                  const iCode = text(item, 'code');
                  const isActive = item.status === 'ACTIVE';

                  return (
                    <tr key={iId} className="hover:bg-subtle/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                            {iName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-fg">{iName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-mono text-xs px-2.5 py-1 rounded bg-subtle border border-border text-fg font-medium">
                          {iCode}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge
                          label={isActive ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                          tone={isActive ? 'success' : 'neutral'}
                        />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="outline"
                            className="text-xs px-2.5 py-1"
                            disabled={!resource.writable}
                            onClick={() => {
                              setEditing(item);
                              setError('');
                            }}
                          >
                            Sửa
                          </Button>
                          <Button
                            variant="outline"
                            className="text-xs px-2.5 py-1"
                            disabled={!resource.writable}
                            onClick={() =>
                              void write((context) =>
                                catalogApi.saveIndustry(
                                  item.industryId,
                                  {
                                    code: item.code,
                                    name: item.name,
                                    status: isActive ? 'INACTIVE' : 'ACTIVE',
                                  },
                                  context,
                                ),
                              )
                            }
                          >
                            {isActive ? 'Ngừng dùng' : 'Kích hoạt lại'}
                          </Button>
                          <ConfirmAction
                            title={`Xóa ngành ${iName}`}
                            buttonLabel="Xóa"
                            disabled={!resource.writable}
                            onConfirm={() =>
                              void write((context) =>
                                catalogApi.deleteIndustry(item.industryId, context),
                              )
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="p-4 border-t border-border">
          <PageControls
            page={page}
            total={totalCount}
            onPage={setPage}
            disabled={resource.loading || resource.busy}
          />
        </div>
      </div>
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
