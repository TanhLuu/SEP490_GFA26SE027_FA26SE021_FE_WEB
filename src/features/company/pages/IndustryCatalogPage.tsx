import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog, PageHeader } from '@/shared/ui';
import { RecordPanel, ResourceFeedback, PageControls, ConfirmAction } from '@/shared/ui/RecordView';
import { COMPANY_API } from '../model/companyContracts';
import { IndustryPicker } from '../components/IndustryPicker';

const base = `${COMPANY_API}/admin/industries`;
const fieldClass = 'min-h-11 w-full rounded-sm border border-border bg-surface p-2';
const errors: Record<string, string> = {
  INDUSTRY_CODE_EXISTS: 'Mã ngành đã tồn tại.',
  INDUSTRY_CODE_IMMUTABLE: 'Không thể đổi mã ngành đã tạo.',
  INDUSTRY_PARENT_CYCLE: 'Ngành cha không hợp lệ vì tạo vòng lặp phân cấp.',
  INDUSTRY_PARENT_INACTIVE: 'Ngành cha đã ngừng sử dụng.',
  INDUSTRY_IN_USE: 'Ngành đã được doanh nghiệp sử dụng. Bạn có thể ngừng sử dụng ngành này.',
  INDUSTRY_HAS_CHILDREN: 'Cần chuyển hoặc xóa các ngành con trước khi xóa ngành này.',
  INDUSTRY_NOT_FOUND: 'Ngành nghề không còn tồn tại.',
  INVALID_INDUSTRY: 'Kiểm tra mã ngành và tên ngành.',
};

export function IndustryCatalogPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | undefined>();
  const resource = useResource<Row>(base, {
    search: search || null,
    status: status || null,
    page,
    pageSize: 20,
  });
  const [error, setError] = useState('');
  async function write(path: string, body: unknown, method: 'POST' | 'PUT' | 'DELETE') {
    setError('');
    const result = await resource.mutate(path, body, method);
    if (result.status === 'error') {
      const code = text(result.error as Row, 'code');
      setError(errors[code] ?? 'Chưa lưu được thay đổi. Tải lại danh sách rồi thử lại.');
    }
    return result;
  }
  return (
    <div className="w-full max-w-5xl space-y-5">
      <PageHeader
        title="Ngành nghề"
        description="Danh mục dùng chung cho doanh nghiệp trên hệ thống."
      />
      <div className="flex flex-wrap items-end gap-3">
        <label className="grow">
          Tìm ngành nghề
          <input
            className={fieldClass}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tên hoặc mã ngành"
          />
        </label>
        <label>
          Trạng thái
          <select
            className={fieldClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả</option>
            <option value="ACTIVE">Đang sử dụng</option>
            <option value="INACTIVE">Ngừng sử dụng</option>
          </select>
        </label>
        <Button
          disabled={!resource.writable}
          onClick={() => {
            setEditing(null);
            setError('');
          }}
        >
          Thêm ngành nghề
        </Button>
      </div>
      <ResourceFeedback {...resource} />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <RecordPanel title="Danh sách ngành nghề">
        {!resource.loading && !rows(resource.data?.items ?? []).length ? (
          <p>Chưa có ngành nghề phù hợp.</p>
        ) : null}
        <ul className="divide-y divide-border">
          {rows(resource.data?.items ?? []).map((item) => (
            <li
              key={text(item, 'industryId')}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="font-semibold">{text(item, 'name')}</p>
                <p className="text-caption text-fg-muted">
                  {text(item, 'code')} ·{' '}
                  {item.status === 'ACTIVE' ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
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
                  disabled={!resource.writable}
                  onClick={() =>
                    void write(
                      `${base}/${item.industryId}`,
                      { ...item, status: item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' },
                      'PUT',
                    )
                  }
                >
                  {item.status === 'ACTIVE' ? 'Ngừng sử dụng' : 'Kích hoạt lại'}
                </Button>
                <ConfirmAction
                  title={`Xóa ngành ${text(item, 'name')}`}
                  disabled={!resource.writable}
                  onConfirm={() => void write(`${base}/${item.industryId}`, undefined, 'DELETE')}
                />
              </div>
            </li>
          ))}
        </ul>
        <PageControls
          page={page}
          total={Number(resource.data?.total ?? 0)}
          onPage={setPage}
          disabled={resource.loading || resource.busy}
        />
      </RecordPanel>
      {editing !== undefined ? (
        <FormDialog
          open
          title={editing ? 'Sửa ngành nghề' : 'Thêm ngành nghề'}
          busy={resource.busy}
          onClose={() => setEditing(undefined)}
        >
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <ResourceFeedback {...resource} />
          <IndustryEditor
            item={editing}
            busy={!resource.writable}
            onSave={async (body) => {
              const result = await write(
                editing ? `${base}/${editing.industryId}` : base,
                body,
                editing ? 'PUT' : 'POST',
              );
              if (result.status === 'success') setEditing(undefined);
            }}
          />
        </FormDialog>
      ) : null}
    </div>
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
  const [parent, setParent] = useState<{ industryId: string; name: string } | undefined>(() =>
    item?.parentIndustryId
      ? { industryId: text(item, 'parentIndustryId'), name: 'Ngành cha hiện tại' }
      : undefined,
  );
  const currentParent = useResource<Row>(
    item?.parentIndustryId ? `${base}/${text(item, 'parentIndustryId')}` : null,
  );
  const displayParent =
    parent && parent.industryId === item?.parentIndustryId && currentParent.data
      ? { industryId: parent.industryId, name: text(currentParent.data, 'name') }
      : parent;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          code,
          name,
          parentIndustryId: parent?.industryId ?? null,
          status: item?.status ?? 'ACTIVE',
        });
      }}
    >
      <label className="block">
        Mã ngành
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
      <label className="block">
        Tên ngành nghề
        <input
          className={fieldClass}
          required
          maxLength={200}
          value={name}
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div>
        <p>Ngành cha (không bắt buộc)</p>
        <IndustryPicker
          admin
          value={displayParent}
          onChange={setParent}
          excludeId={item ? text(item, 'industryId') : undefined}
          disabled={busy}
        />
      </div>
      <Button type="submit" disabled={busy || !name.trim() || !code.trim()}>
        Lưu ngành nghề
      </Button>
    </form>
  );
}
