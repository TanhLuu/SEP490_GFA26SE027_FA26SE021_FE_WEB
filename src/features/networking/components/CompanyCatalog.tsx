import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  FormDialog,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { B2BPage, BusinessNeedView } from '../model/contracts';
import { networkingPaths } from '../networkingPaths';
import { MeasurementUnitPicker } from './MeasurementUnitPicker';

export interface CatalogItem {
  catalogItemId: string;
  companyId: string;
  kind: 'PRODUCT' | 'SERVICE';
  name: string;
  description: string | null;
  price: number | null;
  unitId: string | null;
  unitName: string | null;
  status: 'ACTIVE' | 'HIDDEN';
  version: number;
}
interface CatalogInput {
  kind: string;
  name: string;
  description: string | null;
  price: number | null;
  unitId: string | null;
}
export function CompanyCatalog({
  companyId,
  tenantId,
  owner = false,
}: {
  companyId: string;
  tenantId?: string;
  owner?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CatalogItem | null | undefined>();
  const ownPath = `/b2b-networking/api/companies/${encodeURIComponent(companyId)}/b2b/catalog`;
  const path = owner
    ? ownPath
    : tenantId
      ? `/b2b-networking/api/tenants/${encodeURIComponent(tenantId)}/b2b/companies/${encodeURIComponent(companyId)}/catalog`
      : null;
  const catalog = useResource<B2BPage<CatalogItem>>(path, { page, pageSize: 20 });
  async function save(input: CatalogInput) {
    const result = editing
      ? await catalog.mutate(
          `${ownPath}/${encodeURIComponent(editing.catalogItemId)}`,
          { ...input, status: editing.status, expectedVersion: editing.version },
          'PUT',
        )
      : await catalog.mutate(ownPath, input);
    if (result.status === 'success') setEditing(undefined);
    return result.status === 'success';
  }
  async function toggle(item: CatalogItem) {
    await catalog.mutate(
      `${ownPath}/${encodeURIComponent(item.catalogItemId)}`,
      {
        kind: item.kind,
        name: item.name,
        description: item.description,
        price: item.price,
        unitId: item.unitId,
        status: item.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE',
        expectedVersion: item.version,
      },
      'PUT',
    );
  }
  return (
    <Panel
      title="Sản phẩm & dịch vụ"
      description={
        owner
          ? 'Giới thiệu năng lực của doanh nghiệp cho các hội viên trong cùng hiệp hội. Mục bị ẩn chỉ bạn nhìn thấy.'
          : 'Sản phẩm và dịch vụ do doanh nghiệp giới thiệu.'
      }
    >
      <div className="space-y-4">
        <ResourceFeedback {...catalog} />
        {owner ? (
          <Button disabled={!catalog.writable} onClick={() => setEditing(null)}>
            Thêm sản phẩm / dịch vụ
          </Button>
        ) : null}
        <ul className="grid gap-4 sm:grid-cols-2" aria-label="Danh mục sản phẩm và dịch vụ">
          {(catalog.data?.items ?? []).map((item) => (
            <li key={item.catalogItemId} className="space-y-2 rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-caption text-fg-muted">
                  {item.kind === 'PRODUCT' ? 'Sản phẩm' : 'Dịch vụ'}
                </span>
                {owner ? (
                  <StatusBadge
                    label={item.status === 'ACTIVE' ? 'Đang hiển thị' : 'Đã ẩn'}
                    tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                ) : null}
              </div>
              <h3 className="break-words text-title font-semibold">{item.name}</h3>
              {item.description ? (
                <p className="whitespace-pre-wrap break-words text-body text-fg-secondary">
                  {item.description}
                </p>
              ) : null}
              <p className="font-medium">
                {item.price === null
                  ? 'Giá: liên hệ'
                  : `${formatMoney(item.price)} ₫${item.unitName ? ` / ${item.unitName}` : ''}`}
              </p>
              {owner ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    disabled={!catalog.writable}
                    onClick={() => setEditing(item)}
                  >
                    Sửa
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!catalog.writable}
                    onClick={() => void toggle(item)}
                  >
                    {item.status === 'ACTIVE' ? 'Ẩn' : 'Hiện lại'}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {catalog.data?.items.length === 0 ? (
          <p className="text-fg-muted">
            {owner
              ? 'Chưa có sản phẩm hoặc dịch vụ. Thêm mục đầu tiên để giới thiệu doanh nghiệp.'
              : 'Doanh nghiệp chưa giới thiệu sản phẩm hoặc dịch vụ.'}
          </p>
        ) : null}
        {catalog.data && catalog.data.totalCount > 20 ? (
          <PageControls
            page={page}
            total={catalog.data.totalCount}
            onPage={setPage}
            disabled={catalog.loading || catalog.busy}
          />
        ) : null}
        {editing !== undefined ? (
          <FormDialog
            open
            title={editing ? 'Sửa sản phẩm / dịch vụ' : 'Thêm sản phẩm / dịch vụ'}
            busy={catalog.busy}
            dismissOnBackdrop={false}
            onClose={() => setEditing(undefined)}
          >
            <CatalogEditor
              key={editing?.catalogItemId ?? 'new'}
              initial={editing}
              busy={catalog.busy}
              onSave={save}
              onCancel={() => setEditing(undefined)}
            />
          </FormDialog>
        ) : null}
      </div>
    </Panel>
  );
}
function CatalogEditor({
  initial,
  busy,
  onSave,
  onCancel,
}: {
  initial: CatalogItem | null;
  busy: boolean;
  onSave: (input: CatalogInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState(initial?.kind ?? 'PRODUCT');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [price, setPrice] = useState(initial?.price?.toString() ?? '');
  const [unit, setUnit] = useState({ id: initial?.unitId ?? '', name: initial?.unitName ?? '' });
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    const amount = price === '' ? null : Number(price);
    if (
      !name.trim() ||
      (amount !== null &&
        (!Number.isFinite(amount) || amount < 0 || !/^\d+(\.\d{1,2})?$/.test(price)))
    ) {
      setError('Nhập tên và giá hợp lệ (không âm, tối đa 2 chữ số thập phân).');
      return;
    }
    setError('');
    if (
      !(await onSave({
        kind,
        name: name.trim(),
        description: description.trim() || null,
        price: amount,
        unitId: unit.id || null,
      }))
    )
      setError('Chưa lưu được. Kiểm tra thông báo và tải lại danh mục nếu dữ liệu đã thay đổi.');
  }
  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <SelectField
        label="Loại"
        value={kind}
        onChange={(e) => setKind(e.target.value as CatalogItem['kind'])}
        disabled={busy}
        options={[
          { value: 'PRODUCT', label: 'Sản phẩm' },
          { value: 'SERVICE', label: 'Dịch vụ' },
        ]}
      />
      <TextField
        label="Tên sản phẩm / dịch vụ"
        value={name}
        maxLength={160}
        required
        disabled={busy}
        onChange={(e) => setName(e.target.value)}
      />
      <TextAreaField
        label="Mô tả (không bắt buộc)"
        value={description}
        maxLength={4000}
        rows={3}
        disabled={busy}
        onChange={(e) => setDescription(e.target.value)}
      />
      <TextField
        label="Giá tham khảo (₫, không bắt buộc)"
        type="number"
        inputMode="decimal"
        min="0"
        max="9999999999999999.99"
        step="0.01"
        value={price}
        disabled={busy}
        onChange={(e) => setPrice(e.target.value)}
        hint="Để trống nếu cần trao đổi giá trực tiếp."
      />
      <MeasurementUnitPicker
        id={unit.id}
        name={unit.name}
        disabled={busy}
        onChange={(id, name) => setUnit({ id, name })}
      />
      {unit.id ? (
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => setUnit({ id: '', name: '' })}
        >
          Bỏ đơn vị
        </Button>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>
          Lưu
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

export function CompanyBusinessPosts({
  companyId,
  tenantId,
  owner = false,
}: {
  companyId: string;
  tenantId?: string;
  owner?: boolean;
}) {
  const [page, setPage] = useState(1);
  const path = owner
    ? `/b2b-networking/api/companies/${encodeURIComponent(companyId)}/b2b/needs`
    : tenantId
      ? `/b2b-networking/api/tenants/${encodeURIComponent(tenantId)}/b2b/needs`
      : null;
  const posts = useResource<B2BPage<BusinessNeedView>>(path, {
    page,
    pageSize: 10,
    companyId: owner ? undefined : companyId,
  });
  return (
    <Panel
      title="Bài mua / bán"
      description={
        owner
          ? 'Các bài đăng giao thương của doanh nghiệp.'
          : 'Bài đang hiển thị trong hiệp hội bạn đã chọn.'
      }
    >
      <ResourceFeedback {...posts} />
      <ul className="divide-y divide-border">
        {(posts.data?.items ?? []).map((post) => (
          <li key={post.businessNeedId} className="flex items-center justify-between gap-3 py-3">
            <Link
              className="font-medium text-primary"
              to={
                owner
                  ? networkingPaths.myNeed(post.businessNeedId)
                  : networkingPaths.need(post.businessNeedId)
              }
            >
              {post.title}
            </Link>
            <span>{post.needType === 'BUY' ? 'Muốn mua' : 'Muốn bán'}</span>
          </li>
        ))}
      </ul>
      {posts.data?.items.length === 0 ? <p>Chưa có bài mua / bán.</p> : null}
      {posts.data && posts.data.totalCount > 10 ? (
        <PageControls
          page={page}
          pageSize={10}
          total={posts.data.totalCount}
          onPage={setPage}
          disabled={posts.loading}
        />
      ) : null}
    </Panel>
  );
}
