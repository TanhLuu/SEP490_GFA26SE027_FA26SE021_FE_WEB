import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { ArticleImageDialog } from '@/features/community/components/ArticleImageDialog';
import { ArticleTableDialog } from '@/features/community/components/ArticleTableDialog';
import { ArticleBody } from '@/features/community/components/ArticleBody';
import { PublicArticleReader } from '@/features/community/components/PublicArticleReader';
import { ArticleManagement } from '@/features/community/components/ArticleManagement';
import { articleFileApi } from '@/features/community/api/articleFileApi';
import type { ArticleEditorImage } from '@/features/community/model/articleMedia';
import type { ArticleResponse } from '@/features/community/model/contracts';

const usedId = '11111111-1111-4111-8111-111111111111';
const unusedId = '22222222-2222-4222-8222-222222222222';
const newId = '33333333-3333-4333-8333-333333333333';
const docId = '44444444-4444-4444-8444-444444444444';

function article(overrides: Partial<ArticleResponse> = {}): ArticleResponse {
  return {
    articleId: 'article-a',
    tenantId: 'tenant-a',
    title: 'Tin hiệp hội',
    summary: null,
    body: 'Nội dung',
    bodyFormat: 'MARKDOWN',
    coverObjectKey: null,
    status: 'PUBLISHED',
    visibility: 'MEMBERS_ONLY',
    media: [],
    authorAccountId: 'author-a',
    publishedAt: '2026-12-01T00:00:00Z',
    createdAt: '',
    updatedAt: '',
    version: 2,
    ...overrides,
  };
}
const libraryImage = (fileId: string, usage: ArticleEditorImage['usage']): ArticleEditorImage => ({
  fileId,
  fileName: `${fileId.slice(0, 4)}.png`,
  preview: { path: `/files/${fileId}`, authenticated: true },
  usage,
});
const coverImage = {
  articleMediaId: 'cover',
  mediaType: 'IMAGE' as const,
  objectKey: usedId,
  fileName: 'bia.png',
  externalUrl: null,
  sortOrder: 0,
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(articleFileApi, 'download').mockResolvedValue({
    blob: new Blob(['image'], { type: 'image/png' }),
    fileName: 'tep.png',
  });
  vi.spyOn(articleFileApi, 'upload').mockResolvedValue({
    fileId: newId,
    fileName: 'moi.png',
    contentType: 'image/png',
    mediaType: 'IMAGE',
  });
  vi.stubGlobal('CSS', { escape: (value: string) => value });
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:article-fixture');
      static revokeObjectURL = vi.fn();
    },
  );
});

function backdrop() {
  return screen.getByRole('dialog').parentElement as HTMLElement;
}
function inScrollingBody(element: HTMLElement) {
  return element.closest('.management-form-dialog-body') !== null;
}

test('image dialog keeps its actions outside the scrolling list; upload selects instead of inserting', async () => {
  const library = {
    tenantId: 'tenant-a',
    images: [libraryImage(usedId, 'used'), libraryImage(unusedId, 'unused')],
    disabled: false,
    slots: 1,
    onUploaded: vi.fn(),
    onRemove: vi.fn(),
    onBusy: vi.fn(),
  };
  const onInsert = vi.fn();
  const onClose = vi.fn();
  render(<ArticleImageDialog library={library} onInsert={onInsert} onClose={onClose} />);
  const insert = screen.getByRole('button', { name: 'Chèn ảnh' });
  expect(inScrollingBody(insert)).toBe(false);
  expect(inScrollingBody(screen.getByRole('button', { name: 'Hủy' }))).toBe(false);

  expect(screen.queryByText('Xem hướng dẫn chi tiết')).not.toBeInTheDocument();
  expect(screen.getByText(/Ảnh sẽ được chèn tại vị trí con trỏ/)).toBeVisible();
  const picker = screen.getByLabelText('Thêm tệp');
  const onPick = vi.fn();
  picker.addEventListener('click', onPick);
  await userEvent.click(screen.getByRole('button', { name: 'Thêm tệp' }));
  expect(onPick).toHaveBeenCalledOnce();
  await userEvent.upload(picker, new File(['x'], 'moi.png', { type: 'image/png' }));
  expect(await screen.findByRole('radio', { name: /moi.png/ })).toBeChecked();
  expect(library.onUploaded).not.toHaveBeenCalled();
  expect(onInsert).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Chèn ảnh' }));
  expect(library.onUploaded).toHaveBeenCalledOnce();
  expect(onInsert).toHaveBeenCalledWith(newId, 'moi.png');
});

test('only images used neither in the text nor as cover can be removed; a click outside keeps the dialog', async () => {
  const onRemove = vi.fn();
  const onClose = vi.fn();
  render(
    <ArticleImageDialog
      library={{
        tenantId: 'tenant-a',
        images: [libraryImage(usedId, 'used'), libraryImage(unusedId, 'attached')],
        disabled: false,
        slots: 1,
        onUploaded: vi.fn(),
        onRemove,
        onBusy: vi.fn(),
      }}
      onInsert={vi.fn()}
      onClose={onClose}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Gỡ 1111.png khỏi bài' })).toBeNull();
  expect(screen.getByText('(ảnh đính kèm riêng)')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Gỡ 2222.png khỏi bài' }));
  expect(onRemove).not.toHaveBeenCalled();

  fireEvent.pointerDown(backdrop());
  fireEvent.click(backdrop());
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onRemove).not.toHaveBeenCalled();
});

test('at capacity only kept images can be inserted until a standalone file is removed', async () => {
  const onRemove = vi.fn();
  const onInsert = vi.fn();
  render(
    <ArticleImageDialog
      library={{
        tenantId: 'tenant-a',
        images: [
          libraryImage(usedId, 'used'),
          libraryImage(unusedId, 'unused'),
          libraryImage(docId, 'attached'),
        ],
        disabled: false,
        slots: 0,
        onUploaded: vi.fn(),
        onRemove,
        onBusy: vi.fn(),
      }}
      onClose={vi.fn()}
      onInsert={onInsert}
    />,
  );
  expect(screen.getByRole('button', { name: 'Chèn ảnh' })).toBeEnabled();
  expect(screen.getByRole('radio', { name: /2222/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Thêm tệp' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Gỡ 4444.png khỏi bài' }));
  await userEvent.click(screen.getByRole('radio', { name: /2222/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Gỡ và chèn ảnh' }));
  expect(onRemove).toHaveBeenCalledWith(docId);
  expect(onInsert).toHaveBeenCalledWith(unusedId, '2222.png');
});

test('table dialog inserts from a footer button that stays visible below many rows', async () => {
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(
    <ArticleTableDialog
      initial={Array.from({ length: 9 }, (_, row) => [`A${row}`, `B${row}`])}
      onSave={onSave}
      onClose={onClose}
    />,
  );
  const insert = screen.getByRole('button', { name: 'Chèn bảng' });
  expect(inScrollingBody(insert)).toBe(false);
  await userEvent.click(insert);
  expect(onSave).toHaveBeenCalledOnce();
  expect(onSave.mock.calls[0]?.[0]).toHaveLength(9);

  fireEvent.pointerDown(backdrop());
  fireEvent.click(backdrop());
  expect(onClose).not.toHaveBeenCalled();
});

test('a cover that is also in the text shows once, at the top, in the workspace and on the public page', async () => {
  const value = article({
    coverObjectKey: usedId,
    body: `Mở đầu\n\n![Bìa](file:${usedId})\n\nKết thúc`,
    media: [coverImage],
    visibility: 'PUBLIC',
  });
  const workspace = render(<ArticleBody article={value} mode="management" />);
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(1));
  expect(screen.getByText('Kết thúc')).toBeVisible();
  workspace.unmount();

  render(<PublicArticleReader article={value} />);
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(1));
  expect(screen.getByRole('img').closest('figure')).not.toBeNull();
});

test('history pages by the total and a version shows its summary, scope and files through that version', async () => {
  vi.spyOn(articleFileApi, 'statistics').mockResolvedValue({ uniqueReaders: 3, lastReadAt: null });
  vi.spyOn(articleFileApi, 'revisions').mockResolvedValue({
    items: Array.from({ length: 20 }, (_, index) => ({
      revisionId: `rev-${index + 1}`,
      version: 20 - index,
      savedAt: '2026-12-10T02:00:00Z',
    })),
    totalCount: 20,
    page: 1,
    pageSize: 20,
  });
  vi.spyOn(articleFileApi, 'revision').mockResolvedValue({
    content: article({
      title: 'Tiêu đề cũ',
      summary: 'Tóm tắt cũ',
      visibility: 'PUBLIC',
      media: [
        {
          articleMediaId: 'doc',
          mediaType: 'FILE',
          objectKey: docId,
          fileName: 'cu.pdf',
          externalUrl: null,
          sortOrder: 0,
        },
      ],
    }),
  });
  render(
    <MemoryRouter>
      <ArticleManagement article={article()} />
    </MemoryRouter>,
  );
  expect(await screen.findByText('tài khoản đã đọc', { exact: false })).toBeVisible();
  expect(screen.getByText(/ứng dụng di động/)).toBeVisible();

  await userEvent.click(screen.getByRole('button', { name: 'Xem lịch sử chỉnh sửa' }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(await dialog.findByText('Trang 1/1')).toBeVisible();
  expect(dialog.getByText('20 bản ghi')).toBeVisible();

  await userEvent.click(dialog.getByRole('button', { name: /Phiên bản 20/ }));
  expect(await dialog.findByText('Tóm tắt cũ')).toBeVisible();
  expect(dialog.getByText(/Phạm vi: Công khai/)).toBeVisible();
  await userEvent.click(dialog.getByRole('button', { name: 'Tải cu.pdf' }));
  expect(articleFileApi.download).toHaveBeenCalledWith(
    expect.objectContaining({
      path: `/community-event/api/tenants/tenant-a/articles/article-a/revisions/rev-1/files/${docId}`,
    }),
  );
});
