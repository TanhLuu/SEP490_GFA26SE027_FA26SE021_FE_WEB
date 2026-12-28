import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { ArticleForm } from '@/features/community/components/ArticleForm';
import { EditorPage } from '@/features/community/components/EditorLayout';
import { PageActionBarOutlet, PageActionBarScope } from '@/shared/ui/PageActionBar';
import { ArticleBody } from '@/features/community/components/ArticleBody';
import { articleFileApi } from '@/features/community/api/articleFileApi';
import { contentApi } from '@/features/community/api/contentApi';
import type { ArticleResponse, ArticleWriteRequest } from '@/features/community/model/contracts';
import type { UploadedArticleFile } from '@/features/community/components/ArticleUploads';

const coverId = '11111111-1111-4111-8111-111111111111';
const inlineId = '22222222-2222-4222-8222-222222222222';
const documentId = '33333333-3333-4333-8333-333333333333';
function article(overrides: Partial<ArticleResponse> = {}): ArticleResponse {
  return {
    articleId: 'article-a',
    tenantId: 'tenant-a',
    title: 'Tin hiệp hội',
    summary: null,
    body: 'Nội dung bài viết',
    bodyFormat: 'MARKDOWN',
    coverObjectKey: null,
    status: 'DRAFT',
    visibility: 'PUBLIC',
    media: [],
    authorAccountId: 'author-a',
    publishedAt: null,
    createdAt: '',
    updatedAt: '',
    version: 1,
    ...overrides,
  };
}
const image = (id = coverId, name = 'bia.png'): UploadedArticleFile => ({
  fileId: id,
  fileName: name,
  contentType: 'image/png',
  mediaType: 'IMAGE',
});
const file = (name = 'bia.png', type = 'image/png') => new File(['fixture'], name, { type });
beforeEach(() => {
  vi.spyOn(articleFileApi, 'download').mockResolvedValue({
    blob: new Blob(['image'], { type: 'image/png' }),
    fileName: 'bia.png',
  });
  vi.spyOn(contentApi, 'updateArticle').mockResolvedValue(article());
  vi.spyOn(contentApi, 'createArticle').mockResolvedValue(article());
  vi.spyOn(articleFileApi, 'upload').mockResolvedValue(image());
  vi.stubGlobal('CSS', { escape: (value: string) => value });
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:article-fixture');
      static revokeObjectURL = vi.fn();
    },
  );
});
afterEach(() => vi.unstubAllGlobals());
function mount(value: ArticleResponse | null = article()) {
  return render(
    <MemoryRouter>
      <ArticleForm tenantId="tenant-a" article={value} />
    </MemoryRouter>,
  );
}
function savedRequest() {
  return vi.mocked(contentApi.updateArticle).mock.calls.at(-1)?.[2].content as ArticleWriteRequest;
}

test('the whole article is read-only while a save is in flight and editable again if it fails', async () => {
  let fail: (reason: unknown) => void = () => {};
  vi.mocked(contentApi.updateArticle).mockImplementationOnce(
    () => new Promise((_, reject) => (fail = reject)),
  );
  mount();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(screen.getByRole('textbox', { name: /^Tiêu đề/ })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: /^Tóm tắt/ })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: 'Nội dung' })).toHaveAttribute(
    'contenteditable',
    'false',
  );
  for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
  await act(async () => fail({ status: 400, title: 'INVALID_ARTICLE' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: /^Tiêu đề/ })).toBeEnabled());
  expect(screen.getByRole('textbox', { name: 'Nội dung' })).toHaveAttribute(
    'contenteditable',
    'true',
  );
});

test('an archived article saves its changes without being restored', () => {
  mount(article({ status: 'ARCHIVED', publishedAt: '2026-12-01T00:00:00Z' }));
  expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeEnabled();
});

test('article save remains connected to its form in the shell action bar', async () => {
  render(
    <MemoryRouter>
      <PageActionBarScope enabled>
        <PageActionBarOutlet />
        <main>
          <EditorPage title="Viết bài mới" backTo="/association/news" backLabel="tin tức">
            <ArticleForm tenantId="tenant-a" article={article()} />
          </EditorPage>
        </main>
      </PageActionBarScope>
    </MemoryRouter>,
  );
  const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Lưu bản nháp' });
  expect(save.closest('form')).toBeNull();
  expect(save.form).toBe(screen.getByRole('textbox', { name: /Tiêu đề/ }).closest('form'));
  await userEvent.click(save);
  expect(contentApi.updateArticle).toHaveBeenCalledWith(
    'tenant-a',
    'article-a',
    expect.objectContaining({ content: expect.objectContaining({ title: 'Tin hiệp hội' }) }),
    expect.any(AbortSignal),
  );
});

test('new article uploads a standalone cover, blocks saving while uploading and saves its media', async () => {
  let finish!: (value: UploadedArticleFile) => void;
  vi.mocked(articleFileApi.upload).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  mount(null);
  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox', { name: /Tiêu đề/ }), 'Tin mới');
  fireEvent.input(screen.getByRole('textbox', { name: 'Nội dung' }), {
    target: { innerHTML: '<p>Nội dung mới</p>' },
  });
  await user.upload(screen.getByLabelText('Tải ảnh bìa'), file());
  expect(screen.getByRole('button', { name: 'Lưu bản nháp' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Thêm video' })).toBeDisabled();
  await act(async () => finish(image()));
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(contentApi.createArticle).toHaveBeenCalledWith(
    'tenant-a',
    expect.objectContaining({
      coverObjectKey: coverId,
      media: [expect.objectContaining({ mediaType: 'IMAGE', objectKey: coverId })],
    }),
    expect.any(AbortSignal),
  );
});

test('replacing and removing a cover excludes unused images from the save request', async () => {
  mount(
    article({
      coverObjectKey: inlineId,
      media: [
        {
          articleMediaId: 'old',
          mediaType: 'IMAGE',
          fileName: 'cu.png',
          objectKey: inlineId,
          externalUrl: null,
          sortOrder: 0,
        },
      ],
    }),
  );
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText('Đổi ảnh'), file());
  await user.click(screen.getByRole('button', { name: 'Xem trước bài viết' }));
  const preview = within(screen.getByRole('dialog'));
  await waitFor(() => expect(preview.getAllByRole('img')).toHaveLength(1));
  expect(preview.queryByText('Tệp & liên kết đính kèm')).not.toBeInTheDocument();
  await user.click(preview.getByRole('button', { name: 'Đóng' }));
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(savedRequest().coverObjectKey).toBe(coverId);
  expect(savedRequest().media).toEqual([expect.objectContaining({ objectKey: coverId })]);
  await user.click(screen.getByRole('button', { name: 'Bỏ ảnh bìa' }));
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(savedRequest()).toMatchObject({ coverObjectKey: null, media: [] });
});

test('drop uploads a cover and an inline image can replace it without uploading again', async () => {
  mount(
    article({
      body: `Nội dung\n![Trong bài](file:${inlineId})`,
      media: [
        {
          articleMediaId: 'inline',
          mediaType: 'IMAGE',
          fileName: 'trong-bai.png',
          objectKey: inlineId,
          externalUrl: null,
          sortOrder: 0,
        },
      ],
    }),
  );
  fireEvent.drop(screen.getByRole('button', { name: /Tải ảnh bìa/ }), {
    dataTransfer: { files: [file()] },
  });
  await screen.findByRole('button', { name: 'Bỏ ảnh bìa' });
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Chọn ảnh bìa: trong-bai.png' }));
  await user.click(screen.getByRole('button', { name: 'Bỏ ảnh bìa' }));
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(savedRequest()).toMatchObject({
    coverObjectKey: null,
    media: [expect.objectContaining({ objectKey: inlineId })],
  });
  expect(articleFileApi.upload).toHaveBeenCalledTimes(1);
});

test('attachments reject images, accept PDF, and allow adding, editing and removing HTTPS videos', async () => {
  mount();
  const user = userEvent.setup({ applyAccept: false });
  const input = screen.getByLabelText('Tải tài liệu');
  await user.upload(input, file());
  expect(
    await screen.findByText(
      'Loại tệp này không dùng được. Chỉ nhận PDF, Word (.docx) hoặc Excel (.xlsx).',
    ),
  ).toBeVisible();
  expect(articleFileApi.upload).not.toHaveBeenCalled();
  vi.mocked(articleFileApi.upload).mockResolvedValueOnce({
    fileId: documentId,
    fileName: 'quy-che.pdf',
    contentType: 'application/pdf',
    mediaType: 'FILE',
  });
  await user.upload(input, file('quy-che.pdf', 'application/pdf'));
  expect(await screen.findByText('quy-che.pdf')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Thêm video' }));
  await user.type(screen.getByLabelText('Tên video'), 'Giới thiệu');
  await user.type(screen.getByLabelText(/Địa chỉ video/), 'http://example.test/video');
  await user.click(screen.getByRole('button', { name: 'Lưu video' }));
  expect(screen.getByText(/Nhập địa chỉ video HTTPS hợp lệ/)).toBeVisible();
  await user.clear(screen.getByLabelText(/Địa chỉ video/));
  await user.type(screen.getByLabelText(/Địa chỉ video/), 'https://example.test/video');
  await user.click(screen.getByRole('button', { name: 'Lưu video' }));
  await user.click(screen.getByRole('button', { name: 'Sửa video Giới thiệu' }));
  await user.clear(screen.getByLabelText('Tên video'));
  await user.type(screen.getByLabelText('Tên video'), 'Video mới');
  await user.click(screen.getByRole('button', { name: 'Lưu video' }));
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(savedRequest().media).toEqual([
    expect.objectContaining({ mediaType: 'FILE', objectKey: documentId }),
    expect.objectContaining({
      mediaType: 'VIDEO_LINK',
      externalUrl: 'https://example.test/video',
      fileName: 'Video mới',
    }),
  ]);
  await user.click(screen.getByRole('button', { name: 'Gỡ quy-che.pdf' }));
  expect(screen.queryByText('quy-che.pdf')).not.toBeInTheDocument();
});

test('More than 10 files block additional uploads but not video links and media validation is visible', async () => {
  mount(
    article({
      media: Array.from({ length: 11 }, (_, index) => ({
        articleMediaId: `file-${index}`,
        mediaType: 'FILE',
        fileName: `file-${index}.pdf`,
        objectKey: documentId,
        externalUrl: null,
        sortOrder: index,
      })),
    }),
  );
  expect(screen.getByLabelText('Tải tài liệu')).toBeDisabled();
  expect(screen.getByRole('button', { name: /Tải ảnh bìa/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Thêm video' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(
    within(screen.getByRole('region', { name: 'Tệp đính kèm' })).getByRole('alert'),
  ).toHaveTextContent('Mỗi bài tối đa 10 tệp, gồm ảnh bìa, ảnh trong bài và tài liệu đính kèm.');
  expect(contentApi.updateArticle).not.toHaveBeenCalled();
});

test('reader shows cover and inline images once and only documents/video in the attachment list', async () => {
  render(
    <ArticleBody
      article={article({
        coverObjectKey: coverId,
        body: `![Trong bài](file:${inlineId})`,
        media: [
          {
            articleMediaId: 'cover',
            mediaType: 'IMAGE',
            objectKey: coverId,
            fileName: 'bia.png',
            externalUrl: null,
            sortOrder: 0,
          },
          {
            articleMediaId: 'inline',
            mediaType: 'IMAGE',
            objectKey: inlineId,
            fileName: 'trong-bai.png',
            externalUrl: null,
            sortOrder: 1,
          },
          {
            articleMediaId: 'document',
            mediaType: 'FILE',
            objectKey: documentId,
            fileName: 'quy-che.pdf',
            externalUrl: null,
            sortOrder: 2,
          },
          {
            articleMediaId: 'video',
            mediaType: 'VIDEO_LINK',
            objectKey: null,
            fileName: 'Video',
            externalUrl: 'https://example.test/video',
            sortOrder: 3,
          },
        ],
      })}
    />,
  );
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(2));
  const list = screen.getByRole('list');
  expect(within(list).queryByRole('img')).not.toBeInTheDocument();
  expect(within(list).getByRole('button', { name: 'Tải quy-che.pdf' })).toBeVisible();
  expect(within(list).getByRole('link', { name: /Video/ })).toHaveAttribute(
    'href',
    'https://example.test/video',
  );
});

test('the picker follows the last inline use, undo, and the cover independently', async () => {
  const user = userEvent.setup();
  mount(
    article({
      body: 'Tin\n![Ảnh](file:' + inlineId + ')',
      media: [
        {
          articleMediaId: 'inline',
          mediaType: 'IMAGE',
          fileName: 'anh.png',
          objectKey: inlineId,
          externalUrl: null,
          sortOrder: 0,
        },
      ],
    }),
  );
  // jsdom does not implement the formatting queries used when the editor regains focus.
  Object.defineProperties(document, {
    queryCommandValue: { configurable: true, value: () => 'p' },
    queryCommandState: { configurable: true, value: () => false },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'queryCommandValue');
    Reflect.deleteProperty(document, 'queryCommandState');
  });
  const editor = screen.getByRole('textbox', { name: 'Nội dung' });
  const inline = editor.innerHTML;
  const change = (innerHTML: string) => fireEvent.input(editor, { target: { innerHTML } });
  const checkPicker = async (expected: boolean) => {
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(Boolean(dialog.queryByRole('radio', { name: /anh.png/ }))).toBe(expected);
    await user.click(dialog.getByRole('button', { name: 'Hủy' }));
  };
  change(inline + inline);
  change(inline);
  await checkPicker(true);
  change('<p>Tin</p>');
  await checkPicker(false);
  expect(screen.getByText('0/10 tệp')).toBeVisible();
  change(inline);
  await checkPicker(true);
  await user.click(screen.getByRole('button', { name: /anh.png/ }));
  change('<p>Tin</p>');
  await checkPicker(true);
  await user.click(screen.getByRole('button', { name: 'Bỏ ảnh bìa' }));
  await checkPicker(false);
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
  expect(savedRequest().media).toEqual([]);
});
