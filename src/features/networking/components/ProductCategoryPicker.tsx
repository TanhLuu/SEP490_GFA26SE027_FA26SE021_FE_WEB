import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, SelectField } from '@/shared/ui';
import { productCategoriesApi } from '../api/productCategoriesApi';
import { b2bErrorMessage } from '../model/b2bModel';

export function ProductCategoryPicker({
  value,
  onChange,
  disabled,
  error,
}: {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  error?: string;
}) {
  const load = useCallback((signal: AbortSignal) => productCategoriesApi.tree(signal), []);
  const tree = useAsyncResource(load);
  const [groupId, setGroupId] = useState('');
  const selectedGroup = tree.data?.find((group) =>
    group.children.some((leaf) => leaf.productCategoryId === value),
  );
  const group = selectedGroup ?? tree.data?.find((item) => item.productCategoryId === groupId);
  if (tree.status === 'error')
    return (
      <Alert
        tone="warning"
        action={
          <Button type="button" onClick={tree.reload}>
            Thử lại
          </Button>
        }
      >
        {b2bErrorMessage(tree.error)}
      </Alert>
    );
  if (!tree.data) return <p role="status">Đang tải danh mục sản phẩm…</p>;
  return (
    <div className="space-y-3">
      {tree.data.length === 0 ? (
        <Alert tone="warning">Chưa có danh mục đang bật. Vui lòng liên hệ quản trị nền tảng.</Alert>
      ) : null}
      {value && !selectedGroup ? (
        <Alert tone="warning">Danh mục cũ đã tắt. Hãy chọn danh mục đang bật để lưu.</Alert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Nhóm sản phẩm"
          value={group?.productCategoryId ?? ''}
          disabled={disabled}
          placeholder="Chọn nhóm"
          options={tree.data.map((item) => ({ value: item.productCategoryId, label: item.name }))}
          onChange={(event) => {
            setGroupId(event.target.value);
            onChange('');
          }}
        />
        <SelectField
          label="Danh mục sản phẩm"
          required
          value={selectedGroup ? value : ''}
          disabled={disabled || !group}
          placeholder="Chọn danh mục"
          error={error}
          options={(group?.children ?? []).map((item) => ({
            value: item.productCategoryId,
            label: item.name,
          }))}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}
