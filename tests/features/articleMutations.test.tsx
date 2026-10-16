import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAuthBridge } from '@/core/api';
import { createMemoryStore } from '@/core/storage';
import { ArticleManagement } from '@/features/community/components/ArticleManagement';
import type { ArticleResponse, ArticleUpdateRequest } from '@/features/community/model/contracts';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers, type MockReply } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const id = '11111111-1111-4111-8111-111111111111';
const root = `/community-event/api/tenants/${tenant}/articles`;
const base = `${root}/${id}`;
const initial: ArticleResponse = {
  articleId: id,
  tenantId: tenant,
  title: 'Tin cũ',
  body: 'Nội dung cũ',
  bodyFormat: 'MARKDOWN',
  summary: null,
  coverObjectKey: null,
  category: null,
  media: [],
  authorAccountId: id,
  status: 'DRAFT',
  visibility: 'MEMBERS_ONLY',
  publishedAt: null,
  version: 3,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
};
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  registerAuthBridge({
    getAccessToken: () => 'synthetic',
    refreshAccessToken: async () => 'synthetic',
    onAuthenticationLost: () => {},
  });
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
      body: { items: [], page: 1, pageSize: 100, totalCount: 0 },
    }),
    [`GET ${base}`]: () => ({ status: 200, body: initial }),
    [`GET ${base}/statistics`]: () => ({
      status: 200,
      body: { uniqueReaders: 0, lastReadAt: null },
    }),
  });
});

function management(article = initial, canManage = true) {
  render(
    <MemoryRouter initialEntries={['/detail']}>
      <Routes>
        <Route
          path="/detail"
          element={
            <ArticleManagement article={article} canManage={canManage} onChanged={() => {}} />
          }
        />
        <Route path="/association/community/content" element={<h1>Danh sách tin</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

function editor(edit = true) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(
    edit ? `/association/community/content/${id}/edit` : '/association/community/content/new',
    {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'ASSOCIATION_ADMIN',
        scopeType: 'TENANT',
        scopeId: tenant,
      },
    },
  );
}
const bodyInput = () => screen.getByRole('textbox', { name: /^Nội dung/ });

describe('article mutation failures and lifecycle', () => {
  it('cancels deletion, then deletes once with the current version even on a double click', async () => {
    const user = userEvent.setup();
    let complete: ((reply: MockReply) => void) | undefined;
    server.on(
      `DELETE ${base}`,
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    management();
    await user.click(screen.getByRole('button', { name: 'Xóa bản nháp' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(server.callsTo(`DELETE ${base}`)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Xóa bản nháp' }));
    await user.dblClick(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa bản nháp' }),
    );
    await waitFor(() => expect(server.callsTo(`DELETE ${base}`)).toHaveLength(1));
    const call = vi.mocked(fetch).mock.calls.find(([, options]) => options?.method === 'DELETE');
    expect(new URL(String(call?.[0]), 'http://localhost').searchParams.get('version')).toBe('3');
    complete?.({ status: 204 });
    expect(await screen.findByRole('heading', { name: 'Danh sách tin' })).toBeInTheDocument();
  });

  it('keeps the page and explains a delete conflict instead of showing success', async () => {
    const user = userEvent.setup();
    server.on(`DELETE ${base}`, () => ({ status: 409, body: { code: 'CONFLICT' } }));
    management();
    await user.click(screen.getByRole('button', { name: 'Xóa bản nháp' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa bản nháp' }),
    );
    expect(await screen.findByText(/Bài viết đã thay đổi. Hãy tải lại/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Danh sách tin' })).not.toBeInTheDocument();
    expect(server.callsTo(`DELETE ${base}`)).toHaveLength(1);
  });

  it('verifies an uncertain deletion through GET and does not send another delete', async () => {
    const user = userEvent.setup();
    server.on(`DELETE ${base}`, () => {
      throw new TypeError('Response lost');
    });
    server.on(`GET ${base}`, () => ({ status: 404, body: { code: 'NOT_FOUND' } }));
    management();
    await user.click(screen.getByRole('button', { name: 'Xóa bản nháp' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa bản nháp' }),
    );
    expect(await screen.findByRole('heading', { name: 'Danh sách tin' })).toBeInTheDocument();
    expect(server.callsTo(`DELETE ${base}`)).toHaveLength(1);
    expect(server.callsTo(`GET ${base}`)).toHaveLength(1);
  });

  it.each([
    ['PUBLISHED', true],
    ['ARCHIVED', true],
    ['DRAFT', false],
  ] as const)('does not offer deletion for %s with management=%s', (status, canManage) => {
    management({ ...initial, status }, canManage);
    expect(screen.queryByRole('button', { name: 'Xóa bản nháp' })).not.toBeInTheDocument();
  });

  it('blocks duplicate creation when the server may have saved but the response was lost', async () => {
    server.on(`POST ${root}`, () => {
      throw new TypeError('Response lost');
    });
    const { user } = editor(false);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Bài cần giữ');
    fireEvent.change(bodyInput(), { target: { value: 'Nội dung chưa xác nhận' } });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText('Chưa xác nhận kết quả lưu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu bản nháp' })).toBeDisabled();
    expect(bodyInput()).toHaveValue('Nội dung chưa xác nhận');
    const form = bodyInput().closest('form');
    if (!form) throw new Error('Missing editor form');
    fireEvent.submit(form);
    expect(server.callsTo(`POST ${root}`)).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Kiểm tra bài đã lưu trong tab mới' })).toHaveAttribute(
      'target',
      '_blank',
    );
  });

  it('recognizes an edit that committed before the response was lost without saving twice', async () => {
    let stored = initial;
    server.on(`GET ${base}`, () => ({ status: 200, body: stored }));
    server.on(`PUT ${base}`, (request) => {
      const update = request.body as ArticleUpdateRequest;
      stored = { ...initial, title: update.content.title, body: update.content.body, version: 4 };
      throw new TypeError('Response lost after commit');
    });
    const { user } = editor();
    await screen.findByDisplayValue('Tin cũ');
    fireEvent.change(bodyInput(), { target: { value: 'Nội dung đã lưu' } });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByRole('heading', { name: 'Tin cũ' })).toBeInTheDocument();
    expect(screen.getByText('Nội dung đã lưu')).toBeInTheDocument();
    expect(server.callsTo(`PUT ${base}`)).toHaveLength(1);
    expect(server.callsTo(`GET ${base}`).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('Chưa xác nhận kết quả lưu')).not.toBeInTheDocument();
  });

  it('does not claim an uncertain delete succeeded when the article still exists', async () => {
    const user = userEvent.setup();
    server.on(`DELETE ${base}`, () => ({ status: 503, body: { code: 'UNAVAILABLE' } }));
    management();
    await user.click(screen.getByRole('button', { name: 'Xóa bản nháp' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa bản nháp' }),
    );
    expect(await screen.findByText(/Chưa xác nhận được kết quả/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Danh sách tin' })).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${base}`)).toHaveLength(1);
  });

  it('does not overwrite a different newer version after an ambiguous edit failure', async () => {
    let stored = initial;
    server.on(`GET ${base}`, () => ({ status: 200, body: stored }));
    server.on(`PUT ${base}`, () => {
      stored = { ...initial, body: 'Bài của người khác', version: 4 };
      throw new TypeError('Connection lost');
    });
    const { user } = editor();
    await screen.findByDisplayValue('Tin cũ');
    fireEvent.change(bodyInput(), { target: { value: 'Bản sửa của tôi' } });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText('Chưa xác nhận kết quả lưu')).toBeInTheDocument();
    expect(bodyInput()).toHaveValue('Bản sửa của tôi');
    expect(screen.getByRole('button', { name: 'Lưu bản nháp' })).toBeDisabled();
    expect(server.callsTo(`PUT ${base}`)).toHaveLength(1);
  });

  it('can cancel leaving or discard changes without accidentally submitting the article', async () => {
    const { user } = editor();
    await screen.findByDisplayValue('Tin cũ');
    fireEvent.change(bodyInput(), { target: { value: 'Chưa lưu' } });
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Rời trang khi chưa lưu?' })).getByRole('button', {
        name: 'Hủy',
      }),
    );
    expect(bodyInput()).toHaveValue('Chưa lưu');
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Rời trang khi chưa lưu?' })).getByRole('button', {
        name: 'Bỏ thay đổi',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'Tin cũ' })).toBeInTheDocument();
    expect(screen.getByText('Nội dung cũ')).toBeInTheDocument();
    expect(server.callsTo(`PUT ${base}`)).toHaveLength(0);
    expect(server.callsTo(`POST ${root}`)).toHaveLength(0);
  });

  it('retains local edits when another user saved a newer version', async () => {
    server.on(`PUT ${base}`, () => ({ status: 409, body: { code: 'CONFLICT' } }));
    const { user } = editor();
    await screen.findByDisplayValue('Tin cũ');
    fireEvent.change(bodyInput(), { target: { value: 'Nội dung của tôi' } });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText(/Bài viết đã được người khác cập nhật/)).toBeInTheDocument();
    expect(bodyInput()).toHaveValue('Nội dung của tôi');
    expect(server.callsTo(`PUT ${base}`)).toHaveLength(1);
  });
});
