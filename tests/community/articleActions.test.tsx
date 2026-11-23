import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { ArticleActions } from '@/features/community/components/ArticleActions';
import { contentApi } from '@/features/community/api/contentApi';
import { articleFileApi } from '@/features/community/api/articleFileApi';
import { registerAuthBridge } from '@/core/api';
import type { ArticleResponse } from '@/features/community/model/contracts';

function article(status: ArticleResponse['status']): ArticleResponse {
  return {
    articleId: 'article-a',
    tenantId: 'tenant-a',
    title: 'Bài công khai',
    summary: null,
    body: 'Nội dung',
    bodyFormat: 'TEXT',
    coverObjectKey: null,
    media: [],
    status,
    visibility: 'PUBLIC',
    authorAccountId: 'author-a',
    publishedAt: '2026-11-16T00:00:00Z',
    createdAt: '',
    updatedAt: '',
    version: 4,
  };
}

function mount(status: ArticleResponse['status']) {
  const restored = vi.fn();
  render(
    <MemoryRouter initialEntries={['/article']}>
      <Routes>
        <Route
          path="/article"
          element={
            <ArticleActions
              article={article(status)}
              canManage
              onUpdated={vi.fn()}
              onRestored={restored}
            />
          }
        />
        <Route path="/association/community/content" element={<p>Danh sách tin tức</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return restored;
}

test.each(['PUBLISHED', 'ARCHIVED'] as const)(
  'edit availability follows %s, independently of PUBLIC visibility',
  (status) => {
    mount(status);
    const edit = screen.queryByRole('link', { name: 'Chỉnh sửa' });
    if (status === 'PUBLISHED')
      expect(edit).toHaveAttribute('href', '/association/community/content/article-a/edit');
    else expect(edit).toBeNull();
  },
);

test('a draft has one publish action and confirms before publishing with automatic notification', async () => {
  const publish = vi.spyOn(contentApi, 'publishArticle').mockResolvedValue(article('PUBLISHED'));
  mount('DRAFT');
  expect(screen.getAllByRole('button', { name: /Xuất bản/ })).toHaveLength(1);
  expect(screen.queryByRole('button', { name: /không thông báo/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Xuất bản' }));
  expect(publish).not.toHaveBeenCalled();
  expect(screen.getByText(/Hệ thống tự gửi thông báo tới hội viên/)).toBeVisible();
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
  expect(publish).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Xuất bản' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xuất bản' }),
  );
  await waitFor(() => expect(publish).toHaveBeenCalledOnce());
  expect(publish).toHaveBeenCalledWith('tenant-a', 'article-a', 4, expect.any(AbortSignal));
});

test('the publish API sends only the article version', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify(article('PUBLISHED')), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', request);
  registerAuthBridge({
    getAccessToken: () => 'fixture',
    refreshAccessToken: async () => null,
    onAuthenticationLost: () => {},
  });
  try {
    await contentApi.publishArticle('tenant-a', 'article-a', 4);
    expect(request).toHaveBeenCalledOnce();
    const [url, options] = request.mock.calls[0] ?? [];
    expect(String(url)).toContain('/articles/article-a/publish');
    expect(options?.method).toBe('POST');
    expect(JSON.parse(String(options?.body))).toEqual({ version: 4 });
  } finally {
    registerAuthBridge(null);
    vi.unstubAllGlobals();
  }
});

test('restore still requires confirmation, sends the current version and refreshes the page', async () => {
  const restore = vi.spyOn(contentApi, 'restoreArticle').mockResolvedValue(article('PUBLISHED'));
  const refreshed = mount('ARCHIVED');
  await userEvent.click(screen.getByRole('button', { name: 'Khôi phục bài viết' }));
  expect(restore).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Khôi phục' }));
  await waitFor(() => expect(refreshed).toHaveBeenCalledOnce());
  expect(restore).toHaveBeenCalledWith('tenant-a', 'article-a', 4, expect.any(AbortSignal));
});

test('permanent deletion confirms before calling the API and returns to the article list', async () => {
  const remove = vi.spyOn(articleFileApi, 'deleteArticle').mockResolvedValue(undefined);
  mount('ARCHIVED');
  await userEvent.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));
  expect(remove).not.toHaveBeenCalled();
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa vĩnh viễn' }),
  );
  await screen.findByText('Danh sách tin tức');
  expect(remove).toHaveBeenCalledWith('tenant-a', 'article-a', 4, expect.any(AbortSignal));
});
