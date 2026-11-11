import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
};

beforeEach(() => {
  vi.resetAllMocks();
  api.tree.mockResolvedValue([{ ...root, children: [{ ...leaf, children: [] }] }]);
  api.list.mockResolvedValue({ items: [root, leaf], page: 1, pageSize: 20, totalCount: 2 });
  api.roots.mockResolvedValue([root]);
});
describe('Danh mục sản phẩm', () => {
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
    const deletes = await screen.findAllByRole('button', { name: 'Xóa' });
    fireEvent.click(deletes[1]);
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
});
