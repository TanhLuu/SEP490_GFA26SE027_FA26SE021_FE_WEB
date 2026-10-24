import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { ArticleEditorPage } from '@/features/community/pages/ArticleAdminPages';
import { ArticleFilters } from '@/features/community/components/ArticleFilters';
import { CommunityAuthorityContext } from '@/features/community/model/scopeContext';

const mock = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@/features/community/api/contentApi', () => ({
  contentApi: { createArticle: mock.create },
}));

beforeEach(() => mock.create.mockReset());

it('saves an association draft without loading or selecting a category', async () => {
  mock.create.mockResolvedValue({ articleId: 'saved' });
  const router = createMemoryRouter(
    [
      {
        path: '/association/community/content/new',
        element: (
          <CommunityAuthorityContext.Provider
            value={{ tenantId: 'tenant', permissions: [], allows: () => true }}
          >
            <ArticleEditorPage />
          </CommunityAuthorityContext.Provider>
        ),
      },
      { path: '/association/community/content/saved', element: <p>Đã lưu bài</p> },
    ],
    { initialEntries: ['/association/community/content/new'] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: 'Tin mới' } });
  fireEvent.change(screen.getByLabelText(/Nội dung/), { target: { value: 'Nội dung bài viết' } });
  expect(screen.queryByLabelText('Danh mục')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  await waitFor(() => expect(mock.create).toHaveBeenCalledOnce());
  expect(mock.create.mock.calls[0]?.[1]).toEqual({
    title: 'Tin mới',
    body: 'Nội dung bài viết',
    summary: null,
    visibility: 'MEMBERS_ONLY',
    bodyFormat: 'MARKDOWN',
    coverObjectKey: null,
    media: [],
  });
  expect(await screen.findByText('Đã lưu bài')).toBeInTheDocument();
});

it('keeps title and date filtering after removing categories', () => {
  const apply = vi.fn();
  render(<ArticleFilters onApply={apply} />);
  expect(screen.queryByLabelText('Danh mục')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Tìm tiêu đề'), { target: { value: ' hội viên ' } });
  fireEvent.change(screen.getByLabelText('Đăng từ ngày'), { target: { value: '2026-10-24' } });
  fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-10-25' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tìm' }));
  expect(apply).toHaveBeenLastCalledWith({
    search: 'hội viên',
    publishedFrom: '2026-10-23T17:00:00.000Z',
    publishedTo: '2026-10-25T16:59:59.999Z',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đặt lại' }));
  expect(apply).toHaveBeenLastCalledWith({});
});
