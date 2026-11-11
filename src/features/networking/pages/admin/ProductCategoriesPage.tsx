import { useCallback, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  FormDialog,
  PageHeader,
  Panel,
  Pagination,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { ResourceView } from '@/features/community';
import { productCategoriesApi } from '../../api/productCategoriesApi';
import { b2bErrorMessage } from '../../model/b2bModel';
import type { ProductCategory } from '../../model/contracts';

export function ProductCategoriesPage() {
  const [query, setQuery] = useState({
    search: '',
    active: '',
    parentId: '',
    page: 1,
    pageSize: 20,
  });
  const load = useCallback(
    (signal: AbortSignal) => productCategoriesApi.list(query, signal),
    [query],
  );
  const categories = useAsyncResource(load);
  const roots = useAsyncResource(productCategoriesApi.roots);
  const [editing, setEditing] = useState<ProductCategory | null | undefined>();
  const [removing, setRemoving] = useState<ProductCategory | null>(null);
  const [error, setError] = useState('');
  const remove = useSubmitAction((signal, item: ProductCategory) =>
    productCategoriesApi.remove(item, signal),
  );
  const toggle = useSubmitAction((signal, item: ProductCategory) =>
    productCategoriesApi.save(
      item.productCategoryId,
      {
        code: item.code,
        name: item.name,
        parentId: item.parentId,
        sortOrder: item.sortOrder,
        isActive: !item.isActive,
        expectedVersion: item.version,
      },
      signal,
    ),
  );
  function refresh() {
    categories.reload();
    roots.reload();
  }
  async function deleteCategory() {
    if (!removing) return;
    setError('');
    const result = await remove.run(removing);
    if (result.status === 'success') {
      setRemoving(null);
      if (categories.data?.items.length === 1 && query.page > 1)
        setQuery({ ...query, page: query.page - 1 });
      else categories.reload();
      roots.reload();
    } else if (result.status === 'error') setError(b2bErrorMessage(result.error));
  }
  async function toggleCategory(item: ProductCategory) {
    setError('');
    const result = await toggle.run(item);
    if (result.status === 'error') setError(b2bErrorMessage(result.error));
    refresh();
  }
  return (
    <ManagementWorkspace
      category="Danh mục B2B"
      icon="platform"
      header={
        <PageHeader
          title="Danh mục sản phẩm"
          description="Quản lý nhóm và danh mục con dùng chung cho tin mua, bán. Doanh nghiệp chọn danh mục con khi đăng tin."
          actions={
            <Button
              onClick={() => {
                setError('');
                setEditing(null);
              }}
            >
              Thêm danh mục
            </Button>
          }
        />
      }
      dialogs={
        <>
          {editing !== undefined ? (
            <CategoryEditor
              key={editing?.productCategoryId ?? 'new'}
              item={editing}
              roots={roots.data ?? []}
              rootsLoading={roots.status === 'loading'}
              rootsError={roots.error ? b2bErrorMessage(roots.error) : null}
              retryRoots={roots.reload}
              onClose={() => setEditing(undefined)}
              onSaved={() => {
                setEditing(undefined);
                refresh();
              }}
            />
          ) : null}
          <ConfirmDialog
            open={!!removing}
            title={`Xóa danh mục “${removing?.name ?? ''}”?`}
            description="Danh mục đã có tin sử dụng hoặc nhóm còn danh mục con không thể xóa. Bạn có thể ngừng sử dụng thay thế."
            confirmLabel="Xóa danh mục"
            busy={remove.pending}
            onConfirm={() => void deleteCategory()}
            onCancel={() => setRemoving(null)}
          >
            {error ? <Alert tone="danger">{error}</Alert> : null}
          </ConfirmDialog>
        </>
      }
    >
      <Panel>
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <TextField
            label="Tìm danh mục"
            placeholder="Tên hoặc mã"
            maxLength={200}
            value={query.search}
            onChange={(e) => setQuery({ ...query, search: e.target.value, page: 1 })}
          />
          <SelectField
            label="Trạng thái"
            value={query.active}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'true', label: 'Đang bật' },
              { value: 'false', label: 'Đã tắt' },
            ]}
            onChange={(e) => setQuery({ ...query, active: e.target.value, page: 1 })}
          />
          <SelectField
            label="Nhóm sản phẩm"
            value={query.parentId}
            options={[
              { value: '', label: 'Tất cả nhóm và danh mục' },
              ...(roots.data ?? []).map((x) => ({ value: x.productCategoryId, label: x.name })),
            ]}
            onChange={(e) => setQuery({ ...query, parentId: e.target.value, page: 1 })}
          />
        </div>
        {error && !removing ? <Alert tone="danger">{error}</Alert> : null}
        <ResourceView resource={categories} describe={b2bErrorMessage}>
          {(data) => (
            <>
              {!data.items.length ? (
                <p>Chưa có danh mục phù hợp.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-border text-caption text-fg-muted">
                      <tr>
                        <th className="p-3">Danh mục</th>
                        <th className="p-3">Mã</th>
                        <th className="p-3">Thứ tự</th>
                        <th className="p-3">Trạng thái</th>
                        <th className="p-3">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.items.map((item) => (
                        <tr key={item.productCategoryId}>
                          <td className={`p-3 ${item.parentId ? 'pl-8' : 'font-semibold'}`}>
                            {item.parentName ? (
                              <span className="block text-caption text-fg-muted">
                                {item.parentName} ›
                              </span>
                            ) : null}
                            {item.name}
                          </td>
                          <td className="p-3 text-caption">{item.code}</td>
                          <td className="p-3">{item.parentId ? '—' : item.sortOrder}</td>
                          <td className="p-3">
                            <StatusBadge
                              label={
                                !item.isActive
                                  ? 'Đã tắt'
                                  : item.parentActive
                                    ? 'Đang bật'
                                    : 'Nhóm đang tắt'
                              }
                              tone={item.isActive && item.parentActive ? 'success' : 'neutral'}
                            />
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-2">
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setError('');
                                  setEditing(item);
                                }}
                              >
                                Sửa
                              </Button>
                              <Button
                                variant="ghost"
                                disabled={toggle.pending}
                                onClick={() => void toggleCategory(item)}
                              >
                                {item.isActive ? 'Tắt' : 'Bật'}
                              </Button>
                              <Button
                                variant="danger"
                                onClick={() => {
                                  setError('');
                                  setRemoving(item);
                                }}
                              >
                                Xóa
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {data.totalCount > data.pageSize ? (
                <Pagination
                  page={data.page}
                  totalPages={Math.ceil(data.totalCount / data.pageSize)}
                  totalCount={data.totalCount}
                  onPageChange={(page) => setQuery({ ...query, page })}
                />
              ) : null}
            </>
          )}
        </ResourceView>
      </Panel>
    </ManagementWorkspace>
  );
}

function CategoryEditor({
  item,
  roots,
  rootsLoading,
  rootsError,
  retryRoots,
  onClose,
  onSaved,
}: {
  item: ProductCategory | null;
  roots: ProductCategory[];
  rootsLoading: boolean;
  rootsError: string | null;
  retryRoots: () => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState({
    code: item?.code ?? '',
    name: item?.name ?? '',
    parentId: item?.parentId ?? '',
    sortOrder: item ? item.sortOrder : 0,
    isActive: item?.isActive ?? true,
  });
  const [error, setError] = useState('');
  const save = useSubmitAction((signal) =>
    productCategoriesApi.save(
      item?.productCategoryId,
      {
        ...draft,
        parentId: draft.parentId || null,
        sortOrder: draft.parentId ? null : draft.sortOrder,
        expectedVersion: item?.version,
      },
      signal,
    ),
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (
      !draft.parentId &&
      (draft.sortOrder === null ||
        !Number.isInteger(draft.sortOrder) ||
        draft.sortOrder < 0 ||
        draft.sortOrder > 2147483647)
    ) {
      setError('Nhập thứ tự hiển thị của nhóm là số nguyên từ 0 đến 2.147.483.647.');
      return;
    }
    const result = await save.run();
    if (result.status === 'success') onSaved();
    else if (result.status === 'error') setError(b2bErrorMessage(result.error));
  }
  return (
    <FormDialog
      open
      title={item ? 'Sửa danh mục sản phẩm' : 'Thêm danh mục sản phẩm'}
      busy={save.pending}
      onClose={onClose}
    >
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {rootsError ? (
          <Alert tone="danger">
            {rootsError}
            <Button variant="ghost" type="button" onClick={retryRoots}>
              Tải lại nhóm
            </Button>
          </Alert>
        ) : null}
        <TextField
          label="Mã danh mục"
          required
          maxLength={50}
          pattern="[A-Z0-9_]{1,50}"
          hint="Chữ hoa, số và dấu gạch dưới; tối đa 50 ký tự."
          value={draft.code}
          onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
        />
        <TextField
          label="Tên danh mục"
          required
          maxLength={150}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <SelectField
          label="Nhóm cha"
          value={draft.parentId}
          disabled={rootsLoading || !!rootsError}
          options={[
            { value: '', label: 'Không có — tạo nhóm cấp 1' },
            ...roots
              .filter((x) => x.productCategoryId !== item?.productCategoryId)
              .map((x) => ({
                value: x.productCategoryId,
                label: `${x.name}${x.isActive ? '' : ' (đã tắt)'}`,
              })),
          ]}
          onChange={(e) =>
            setDraft({
              ...draft,
              parentId: e.target.value,
              sortOrder: e.target.value ? null : draft.sortOrder,
            })
          }
        />
        <p className="text-caption text-fg-secondary">
          Tin chỉ chọn danh mục con. Tắt nhóm sẽ làm các danh mục con không thể chọn cho tin mới.
        </p>
        {!draft.parentId ? (
          <TextField
            label="Thứ tự hiển thị"
            type="number"
            required
            min={0}
            max={2147483647}
            step={1}
            value={draft.sortOrder ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                sortOrder: Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber,
              })
            }
          />
        ) : null}
        <CheckboxField
          label="Đang bật"
          checked={draft.isActive}
          onChange={(checked) => setDraft({ ...draft, isActive: checked })}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onClose} disabled={save.pending}>
            Hủy
          </Button>
          <Button type="submit" loading={save.pending} disabled={rootsLoading || !!rootsError}>
            Lưu danh mục
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
