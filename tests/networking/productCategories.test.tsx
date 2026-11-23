import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductCategoryPicker } from '@/features/networking/components/ProductCategoryPicker';
import { ProductCategoriesPage } from '@/features/networking/pages/admin/ProductCategoriesPage';
import { groupProducts } from '@/features/networking/model/productCatalog';
import type { BusinessNeedView } from '@/features/networking/model/contracts';

const api = vi.hoisted(() => ({
  tree: vi.fn(),
  list: vi.fn(),
  roots: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
}));
vi.mock('@/features/networking/api/productCategoriesApi', () => ({ productCategoriesApi: api }));
const root = {
  productCategoryId: 'root',
  parentId: null,
  code: 'FOOD',
  name: 'Nông sản',
  sortOrder: 0,
  isActive: true,
  version: 0,
  parentName: null,
  parentActive: true,
};
const leaf = {
  ...root,
  productCategoryId: 'leaf',
  parentId: 'root',
  code: 'COFFEE',
  name: 'Cà phê',
  parentName: 'Nông sản',
  sortOrder: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  api.tree.mockResolvedValue([{ ...root, children: [{ ...leaf, children: [] }] }]);
  api.list.mockResolvedValue({ items: [root, leaf], page: 1, pageSize: 20, totalCount: 2 });
  api.roots.mockResolvedValue([root]);
});
describe('Danh mục sản phẩm', () => {
  it('coalesces rapid search typing into one request after 350ms', async () => {
    render(
      <MemoryRouter>
        <ProductCategoriesPage />
      </MemoryRouter>,
    );
    await screen.findByText('COFFEE');
    vi.useFakeTimers();
    try {
      const input = screen.getByPlaceholderText('Tên hoặc mã danh mục');
      const before = api.list.mock.calls.length;
      fireEvent.change(input, { target: { value: 'c' } });
      fireEvent.change(input, { target: { value: 'ca' } });
      fireEvent.change(input, { target: { value: 'caphe' } });
      expect(api.list).toHaveBeenCalledTimes(before);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(350);
      });
      expect(api.list).toHaveBeenCalledTimes(before + 1);
      expect(api.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'caphe', page: 1 }),
        expect.any(AbortSignal),
      );
    } finally {
      vi.useRealTimers();
    }
  });
  it('requires choosing a group before a leaf and never submits a root as a post category', async () => {
    const change = vi.fn();
    const view = render(<ProductCategoryPicker value="" onChange={change} />);
    const group = await screen.findByLabelText('Nhóm sản phẩm');
    expect(screen.getByLabelText(/Danh mục sản phẩm/)).toBeDisabled();
    fireEvent.change(group, { target: { value: 'root' } });
    expect(change).toHaveBeenLastCalledWith('');
    fireEvent.change(screen.getByLabelText(/Danh mục sản phẩm/), { target: { value: 'leaf' } });
    expect(change).toHaveBeenLastCalledWith('leaf');
    view.rerender(<ProductCategoryPicker value="leaf" onChange={change} />);
    expect(screen.getByLabelText(/Danh mục sản phẩm/)).toHaveValue('leaf');
  });
  it('offers a retry when the category tree cannot load', async () => {
    api.tree.mockRejectedValueOnce(new Error('network'));
    render(<ProductCategoryPicker value="" onChange={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    await screen.findByLabelText('Nhóm sản phẩm');
    expect(api.tree).toHaveBeenCalledTimes(2);
  });
  it('does not delete until the administrator confirms and sends the displayed version', async () => {
    api.remove.mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <ProductCategoriesPage />
      </MemoryRouter>,
    );
    const deletes = await screen.findAllByRole('button', { name: /^Xóa / });
    const deleteLeaf = deletes[1];
    if (!deleteLeaf) throw new Error('Không tìm thấy nút xóa danh mục con');
    fireEvent.click(deleteLeaf);
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa danh mục' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(leaf, expect.any(AbortSignal)));
  });
  it('groups only active SELL posts and puts uncategorized legacy posts last', () => {
    const post = (id: string, changes: Partial<BusinessNeedView> = {}) =>
      ({
        businessNeedId: id,
        needType: 'SELL',
        status: 'ACTIVE',
        productCategory: { id: 'leaf', code: 'COFFEE', name: 'Cà phê', parentName: 'Nông sản' },
        ...changes,
      }) as BusinessNeedView;
    const groups = groupProducts([
      post('old', { productCategory: null }),
      post('sell'),
      post('buy', { needType: 'BUY' }),
      post('paused', { status: 'PAUSED' }),
    ]);
    expect(groups.map((x) => x.label)).toEqual(['Nông sản › Cà phê', 'Chưa phân loại']);
    expect(groups.flatMap((x) => x.posts).map((x) => x.businessNeedId)).toEqual(['sell', 'old']);
  });
  it('shows order for a new group, then hides it and sends null when a parent is selected', async () => {
    api.save.mockResolvedValue(leaf);
    render(
      <MemoryRouter>
        <ProductCategoriesPage />
      </MemoryRouter>,
    );
    await screen.findByText('COFFEE');
    expect(screen.getByText('—')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thêm danh mục' }));
    expect(screen.getByLabelText(/Thứ tự hiển thị/)).toBeRequired();
    fireEvent.change(screen.getByLabelText(/Mã danh mục/), { target: { value: 'TEA' } });
    fireEvent.change(screen.getByLabelText(/Tên danh mục/), { target: { value: 'Trà' } });
    fireEvent.change(screen.getByLabelText('Nhóm cha'), { target: { value: 'root' } });
    expect(screen.queryByLabelText(/Thứ tự hiển thị/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu danh mục' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ parentId: 'root', sortOrder: null }),
        expect.any(AbortSignal),
      ),
    );
  });
  it('requires a new order when an existing leaf becomes a group', async () => {
    api.save.mockResolvedValue({ ...leaf, parentId: null, sortOrder: 7 });
    render(
      <MemoryRouter>
        <ProductCategoriesPage />
      </MemoryRouter>,
    );
    const editLeaf = (await screen.findAllByRole('button', { name: /^Sửa / }))[1];
    if (!editLeaf) throw new Error('Không tìm thấy nút sửa danh mục con');
    fireEvent.click(editLeaf);
    expect(screen.queryByLabelText(/Thứ tự hiển thị/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nhóm cha'), { target: { value: '' } });
    const order = screen.getByLabelText(/Thứ tự hiển thị/);
    expect(order).toHaveValue(null);
    const form = screen.getByRole('button', { name: 'Lưu danh mục' }).closest('form');
    if (!form) throw new Error('Không tìm thấy form danh mục');
    fireEvent.submit(form);
    expect(
      await screen.findByText('Nhập thứ tự hiển thị của nhóm là số nguyên từ 0 đến 2.147.483.647.'),
    ).toBeInTheDocument();
    expect(api.save).not.toHaveBeenCalled();
    fireEvent.change(order, { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu danh mục' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith(
        'leaf',
        expect.objectContaining({ parentId: null, sortOrder: 7, expectedVersion: 0 }),
        expect.any(AbortSignal),
      ),
    );
  });
  it('clears the saved group order when moving a group under another group', async () => {
    api.roots.mockResolvedValue([
      root,
      { ...root, productCategoryId: 'other', code: 'OTHER', name: 'Khác' },
    ]);
    api.save.mockResolvedValue({ ...root, parentId: 'other', sortOrder: null });
    render(
      <MemoryRouter>
        <ProductCategoriesPage />
      </MemoryRouter>,
    );
    const editGroup = (await screen.findAllByRole('button', { name: /^Sửa / }))[0];
    if (!editGroup) throw new Error('Không tìm thấy nút sửa nhóm danh mục');
    fireEvent.click(editGroup);
    await within(screen.getByRole('dialog')).findByRole('option', { name: 'Khác' });
    fireEvent.change(screen.getByLabelText('Nhóm cha'), { target: { value: 'other' } });
    expect(screen.queryByLabelText(/Thứ tự hiển thị/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu danh mục' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith(
        'root',
        expect.objectContaining({ parentId: 'other', sortOrder: null }),
        expect.any(AbortSignal),
      ),
    );
  });
  it('preserves the display order when saving an existing group', async () => {
    api.list.mockResolvedValue({
      items: [{ ...root, sortOrder: 1 }],
      page: 1,
      pageSize: 20,
      totalCount: 1,
    });
    api.save.mockResolvedValue({ ...root, sortOrder: 1 });
    render(
      <MemoryRouter>
        <ProductCategoriesPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Sửa / }));
    expect(screen.getByLabelText(/Thứ tự hiển thị/)).toHaveValue(1);
    fireEvent.click(screen.getByRole('button', { name: 'Lưu danh mục' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith(
        'root',
        expect.objectContaining({ parentId: null, sortOrder: 1 }),
        expect.any(AbortSignal),
      ),
    );
  });
});
