import { TableRow } from '@/shared/ui/TableRow';
import { useCallback, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  FormDialog,
  Icon,
  PageHeader,
  Pagination,
  SelectField,
  TextField,
} from '@/shared/ui';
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
  const search = useDebounce(query.search);
  const { active, parentId, page, pageSize } = query;
  const load = useCallback(
    (signal: AbortSignal) =>
      productCategoriesApi.list({ search, active, parentId, page, pageSize }, signal),
    [search, active, parentId, page, pageSize],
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
          description="Danh mục hai cấp dùng chung khi doanh nghiệp đăng tin mua, bán."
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
      <ListPanel label="Danh mục sản phẩm">
        <ListToolbar>
          <SearchInput
            label="Tìm danh mục"
            placeholder="Tên hoặc mã danh mục"
            maxLength={200}
            value={query.search}
            onChange={(search) => setQuery({ ...query, search, page: 1 })}
          />
          <FilterSelect
            label="Trạng thái"
            value={query.active}
            options={[
              ['', 'Tất cả'],
              ['true', 'Đang bật'],
              ['false', 'Đã tắt'],
            ]}
            onChange={(active) => setQuery({ ...query, active, page: 1 })}
          />
          <FilterSelect
            label="Nhóm"
            value={query.parentId}
            options={[
              ['', 'Tất cả nhóm'],
              ...(roots.data ?? []).map((x) => [x.productCategoryId, x.name] as const),
            ]}
            onChange={(parentId) => setQuery({ ...query, parentId, page: 1 })}
          />
          {query.search || query.active || query.parentId ? (
            <ClearFiltersButton
              onClick={() => setQuery({ ...query, search: '', active: '', parentId: '', page: 1 })}
            />
          ) : null}
          {/* The page action sits with the list it adds to. */}
          <div className="ml-auto">
            <Button
              onClick={() => {
                setError('');
                setEditing(null);
              }}
            >
              <Icon name="plus" className="h-4 w-4" />
              Thêm danh mục
            </Button>
          </div>
        </ListToolbar>
        {error && !removing ? (
          <div className="px-4 pt-3">
            <Alert tone="danger">{error}</Alert>
          </div>
        ) : null}
        <ResourceView resource={categories} describe={b2bErrorMessage}>
          {(data) => (
            <>
              {!data.items.length ? (
                <p className="px-4 py-8 text-center text-sm text-fg-secondary">
                  Chưa có danh mục phù hợp.
                </p>
              ) : (
                <div className={LIST_SCROLL}>
                  <table className="stack-table w-full min-w-[760px] table-fixed border-collapse text-left">
                    <caption className="sr-only">Danh mục sản phẩm</caption>
                    {/* Fixed widths: switching a group on or off never moves the columns. */}
                    <colgroup>
                      <col className="w-[32%]" />
                      <col className="w-[22%]" />
                      <col className="w-[14%]" />
                      <col className="w-[20%]" />
                      <col className="w-[12%]" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th scope="col" className={LIST_TH}>
                          Danh mục
                        </th>
                        <th scope="col" className={LIST_TH}>
                          Mã
                        </th>
                        <th scope="col" className={`${LIST_TH} text-right`}>
                          Thứ tự hiển thị
                        </th>
                        <th scope="col" className={LIST_TH}>
                          Đang dùng
                        </th>
                        <th scope="col" className={LIST_TH}>
                          <span className="sr-only">Thao tác</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((item) => {
                        const groupOff = Boolean(item.parentId) && !item.parentActive;
                        const available = item.isAvailable ?? (item.isActive && !groupOff);
                        const emptyGroup =
                          !item.parentId && item.isActive && item.isAvailable === false;
                        return (
                          <TableRow
                            key={item.productCategoryId}
                            onOpen={() => {
                              setError('');
                              setEditing(item);
                            }}
                            className={item.parentId ? '' : 'bg-subtle/40'}
                          >
                            <td
                              data-label="Danh mục"
                              className={`${LIST_TD} ${item.parentId ? 'pl-10' : 'font-semibold'}`}
                            >
                              {item.parentName ? (
                                <span className="block text-xs text-fg-secondary">
                                  {item.parentName} ›
                                </span>
                              ) : null}
                              <span className={available ? '' : 'text-fg-muted'}>{item.name}</span>
                            </td>
                            <td
                              data-label="Mã"
                              className={`${LIST_TD} font-mono text-xs text-fg-secondary`}
                            >
                              {item.code}
                            </td>
                            <td
                              data-label="Thứ tự hiển thị"
                              className={`${LIST_TD} text-right tabular-nums text-fg-secondary`}
                            >
                              {item.parentId ? '—' : item.sortOrder}
                            </td>
                            <td data-label="Đang dùng" className={LIST_TD}>
                              <div className="flex items-center gap-2">
                                {/* A group that is off turns its categories off; switch the group on first. */}
                                <StatusSwitch
                                  checked={available}
                                  label={`Đang dùng: ${item.name}`}
                                  disabled={toggle.pending || groupOff || emptyGroup}
                                  onChange={() => void toggleCategory(item)}
                                />
                                {emptyGroup ? (
                                  <span className="text-xs text-fg-secondary">
                                    Chưa có danh mục con đang bật
                                  </span>
                                ) : groupOff ? (
                                  <span className="text-xs whitespace-nowrap text-fg-secondary">
                                    Nhóm đang tắt
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className={`${LIST_TD} py-1.5 text-right whitespace-nowrap`}>
                              <RowIconButton
                                icon="edit"
                                label={`Sửa ${item.name}`}
                                onClick={() => {
                                  setError('');
                                  setEditing(item);
                                }}
                              />
                              <RowIconButton
                                icon="trash"
                                tone="danger"
                                label={`Xóa ${item.name}`}
                                onClick={() => {
                                  setError('');
                                  setRemoving(item);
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
              {data.totalCount > 20 ? (
                <Pagination
                  page={data.page}
                  totalPages={Math.ceil(data.totalCount / data.pageSize)}
                  totalCount={data.totalCount}
                  onPageChange={(page) => setQuery({ ...query, page })}
                  pageSize={query.pageSize}
                  onPageSizeChange={(pageSize) => setQuery({ ...query, pageSize, page: 1 })}
                />
              ) : null}
            </>
          )}
        </ResourceView>
      </ListPanel>
    </ManagementWorkspace>
  );
}

const MAX_SORT_ORDER = 2_147_483_647;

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
    isActive: item?.isActive ?? true,
  });
  const [error, setError] = useState('');
  // Undefined follows the suggested order as groups load. Null means the user cleared the field.
  const [orderInput, setOrderInput] = useState<number | null | undefined>(
    item?.sortOrder ?? undefined,
  );
  const sortOrder =
    orderInput === undefined
      ? rootsLoading || rootsError
        ? null
        : Math.min(
            MAX_SORT_ORDER,
            roots.reduce((max, root) => Math.max(max, root.sortOrder ?? 0), 0) + 10,
          )
      : orderInput;
  const parentOff = roots.some(
    (root) => root.productCategoryId === draft.parentId && !root.isActive,
  );
  const save = useSubmitAction((signal) =>
    productCategoriesApi.save(
      item?.productCategoryId,
      {
        ...draft,
        parentId: draft.parentId || null,
        sortOrder: draft.parentId ? null : sortOrder,
        expectedVersion: item?.version,
      },
      signal,
    ),
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (rootsLoading || rootsError) return;
    if (
      !draft.parentId &&
      (sortOrder === null ||
        !Number.isInteger(sortOrder) ||
        sortOrder < 0 ||
        sortOrder > MAX_SORT_ORDER)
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
              isActive: roots.some(
                (root) => root.productCategoryId === e.target.value && !root.isActive,
              )
                ? item?.parentId === e.target.value && item.isActive
                : draft.isActive,
            })
          }
        />
        <p className="text-caption text-fg-secondary">
          Tin chỉ chọn danh mục con. Tắt nhóm sẽ làm các danh mục con không thể chọn cho tin mới.
        </p>
        {!draft.parentId ? (
          <TextField
            label="Thứ tự hiển thị"
            hint="Số nhỏ hơn được hiển thị trước. Nếu trùng thứ tự, các nhóm được sắp xếp theo tên."
            type="number"
            required
            min={0}
            max={MAX_SORT_ORDER}
            step={1}
            value={sortOrder ?? ''}
            onChange={(e) =>
              setOrderInput(Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber)
            }
          />
        ) : null}
        <CheckboxField
          label="Đang bật"
          description={parentOff ? 'Hãy bật nhóm cha trước.' : undefined}
          disabled={parentOff}
          checked={draft.isActive}
          onChange={(checked) => setDraft({ ...draft, isActive: checked })}
        />
        <div className="management-form-actions">
          <Button variant="outline" type="button" onClick={onClose} disabled={save.pending}>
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
