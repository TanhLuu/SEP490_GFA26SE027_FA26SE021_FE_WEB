import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type {
  ArticleResponse,
  ArticleUpdateRequest,
  ArticleWriteRequest,
} from '@/features/community/model/contracts';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const imageId = '11111111-1111-4111-8111-111111111111';
const articleId = '33333333-3333-4333-8333-333333333333';
const root = `/community-event/api/tenants/${tenant}/articles`;
const initial = 'Đoạn đầu.\n\nĐoạn cuối.';
const imageMarkup = `![hinh anh.png](file:${imageId})`;
const context = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;
const content = () => screen.getByRole('textbox', { name: /^Nội dung/ }) as HTMLTextAreaElement;
let server: ReturnType<typeof installIamServer>;

function open(path = '/association/community/content/new') {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

beforeEach(() => {
  server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: {
        scopeType: 'TENANT',
        scopeId: tenant,
        roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
        permissions: ['COMMUNITY_CONTENT_READ', 'COMMUNITY_CONTENT_MANAGE'],
        mfaVerified: true,
      },
    }),
    [`GET /community-event/api/tenants/${tenant}/content/categories`]: () => ({
      status: 200,
      body: { items: [], totalCount: 0, page: 1, pageSize: 100 },
    }),
    [`POST ${root}/uploads`]: () => ({
      status: 200,
      body: {
        fileId: imageId,
        fileName: 'hinh anh.png',
        contentType: 'image/png',
        mediaType: 'IMAGE',
      },
    }),
    [`POST ${root}`]: () => ({ status: 422, body: { code: 'VALIDATION_ERROR' } }),
  });
});

describe('article images and attachments', () => {
  it('uploads an image into the middle, saves its cover and media, and removes every reference together', async () => {
    const { user } = open();
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Tin mới');
    fireEvent.change(content(), { target: { value: initial } });
    content().setSelectionRange(initial.indexOf('Đoạn cuối.'), initial.indexOf('Đoạn cuối.'));
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh' }));
    await user.upload(
      screen.getByLabelText('Tải ảnh mới và chèn vào bài'),
      new File(['png'], 'hinh anh.png', { type: 'image/png' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(content().value).toBe(`Đoạn đầu.\n\n${imageMarkup}\n\nĐoạn cuối.`);
    expect(content()).toHaveFocus();
    expect(screen.queryByRole('heading', { name: 'Ảnh và tài liệu' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Ảnh, tài liệu và video' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Tệp đính kèm' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh' }));
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh đã chọn' }));
    expect(content().value.split(imageMarkup)).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Đặt làm ảnh bìa' }));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await waitFor(() => expect(server.callsTo(`POST ${root}`)).toHaveLength(1));
    const saved = server.callsTo(`POST ${root}`)[0]?.body as ArticleWriteRequest;
    expect(saved.bodyFormat).toBe('MARKDOWN');
    expect(saved.coverObjectKey).toBe(imageId);
    expect(saved.body).toContain(imageMarkup);
    expect(saved.media).toEqual([
      { mediaType: 'IMAGE', objectKey: imageId, fileName: 'hinh anh.png', sortOrder: 0 },
    ]);
    await user.click(screen.getByRole('button', { name: 'Gỡ hinh anh.png' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(content().value).toContain(imageMarkup);
    await user.click(screen.getByRole('button', { name: 'Gỡ hinh anh.png' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gỡ ảnh' }));
    expect(content().value).not.toContain(`file:${imageId}`);
    expect(content().value).toContain('Đoạn đầu.');
    expect(content().value).toContain('Đoạn cuối.');
    expect(screen.queryByRole('button', { name: 'Bỏ ảnh bìa' })).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${root}`)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await waitFor(() => expect(server.callsTo(`POST ${root}`)).toHaveLength(2));
    expect(server.callsTo(`POST ${root}`)[1]?.body).toMatchObject({
      coverObjectKey: null,
      media: [],
    });
  });

  it('preserves the caret after a failed upload and retries without duplicating media', async () => {
    server.on(`POST ${root}/uploads`, () => ({ status: 503, body: { code: 'UNAVAILABLE' } }));
    const { user } = open();
    await screen.findByRole('heading', { name: 'Viết bài mới' });
    fireEvent.change(content(), { target: { value: initial } });
    content().setSelectionRange(9, 9);
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh' }));
    const file = new File(['png'], 'hinh anh.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('Tải ảnh mới và chèn vào bài'), file);
    await waitFor(() => expect(screen.getByLabelText('Tải ảnh mới và chèn vào bài')).toBeEnabled());
    expect(content().value).toBe(initial);
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toBeInTheDocument();
    server.on(`POST ${root}/uploads`, () => ({
      status: 200,
      body: {
        fileId: imageId,
        fileName: 'hinh anh.png',
        mediaType: 'IMAGE',
        contentType: 'image/png',
      },
    }));
    await user.upload(screen.getByLabelText('Tải ảnh mới và chèn vào bài'), file);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(content().value).toBe(`Đoạn đầu.\n\n${imageMarkup}\n\nĐoạn cuối.`);
    expect(screen.getAllByRole('button', { name: 'Đặt làm ảnh bìa' })).toHaveLength(1);
    expect(server.callsTo(`POST ${root}/uploads`)).toHaveLength(2);
  });

  it('validates video links in a popup and only attaches them after confirmation', async () => {
    const { user } = open();
    await screen.findByRole('heading', { name: 'Viết bài mới' });
    await user.click(screen.getByRole('button', { name: 'Thêm video' }));
    await user.type(screen.getByRole('textbox', { name: 'Tên video' }), 'Giới thiệu');
    await user.type(
      screen.getByRole('textbox', { name: 'Địa chỉ video' }),
      'http://example.com/video',
    );
    await user.click(screen.getByRole('button', { name: 'Lưu video' }));
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('HTTPS');
    await user.clear(screen.getByRole('textbox', { name: 'Địa chỉ video' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Địa chỉ video' }),
      'https://example.com/video',
    );
    await user.click(screen.getByRole('button', { name: 'Lưu video' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('https://example.com/video')).toBeInTheDocument();
    expect(server.callsTo(`POST ${root}`)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Sửa video' }));
    expect(screen.getByRole('textbox', { name: 'Tên video' })).toHaveValue('Giới thiệu');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    await user.click(screen.getByRole('button', { name: 'Gỡ Giới thiệu' }));
    expect(screen.getByText('Chưa có tệp đính kèm.')).toBeInTheDocument();
  });

  it('reuses a saved image through its article-scoped file URL without uploading another copy', async () => {
    const article: ArticleResponse = {
      articleId,
      tenantId: tenant,
      title: 'Tin đã lưu',
      body: initial,
      bodyFormat: 'MARKDOWN',
      summary: null,
      coverObjectKey: null,
      status: 'DRAFT',
      visibility: 'MEMBERS_ONLY',
      category: null,
      media: [
        {
          articleMediaId: imageId,
          mediaType: 'IMAGE',
          fileName: 'hinh anh.png',
          objectKey: imageId,
          externalUrl: null,
          sortOrder: 0,
        },
      ],
      authorAccountId: imageId,
      publishedAt: null,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
      version: 2,
    };
    server.on(`GET ${root}/${articleId}`, () => ({ status: 200, body: article }));
    server.on(`PUT ${root}/${articleId}`, () => ({
      status: 422,
      body: { code: 'VALIDATION_ERROR' },
    }));
    const { user } = open(`/association/community/content/${articleId}/edit`);
    await screen.findByDisplayValue('Tin đã lưu');
    content().setSelectionRange(0, 0);
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh' }));
    await waitFor(() =>
      expect(server.callsTo(`GET ${root}/${articleId}/files/${imageId}`)).toHaveLength(1),
    );
    await user.click(screen.getByRole('button', { name: 'Chèn ảnh đã chọn' }));
    expect(content().value).toBe(`${imageMarkup}\n\n${initial}`);
    expect(server.callsTo(`POST ${root}/uploads`)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await waitFor(() => expect(server.callsTo(`PUT ${root}/${articleId}`)).toHaveLength(1));
    const request = server.callsTo(`PUT ${root}/${articleId}`)[0]?.body as ArticleUpdateRequest;
    expect(request.version).toBe(2);
    expect(request.content.media).toHaveLength(1);
    expect(request.content.body).toBe(`${imageMarkup}\n\n${initial}`);
  });
});
