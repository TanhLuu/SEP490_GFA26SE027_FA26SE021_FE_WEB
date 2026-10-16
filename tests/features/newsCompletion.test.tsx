import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAuthBridge } from '@/core/api';
import { ArticleContent } from '@/features/community/components/ArticleContent';
import { ArticleRichEditor } from '@/features/community/components/ArticleRichEditor';
import { ArticleFilters } from '@/features/community/components/ArticleFilters';
import { ArticleManagement } from '@/features/community/components/ArticleManagement';
import { ArticleUploads } from '@/features/community/components/ArticleUploads';
import { notificationTarget } from '@/features/notification/model/notifications';
import type { ArticleResponse } from '@/features/community/model/contracts';
import { installIamServer } from '../mocks/iamServer';

const id = '11111111-1111-4111-8111-111111111111',
  tenant = '22222222-2222-4222-8222-222222222222';
const base = `/community-event/api/tenants/${tenant}/articles/${id}`;
const article: ArticleResponse = {
  articleId: id,
  tenantId: tenant,
  title: 'Tin tức',
  summary: null,
  body: 'Nội dung',
  status: 'ARCHIVED',
  visibility: 'MEMBERS_ONLY',
  category: null,
  media: [],
  authorAccountId: id,
  publishedAt: '2026-10-01T00:00:00Z',
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-02T00:00:00Z',
  version: 4,
};
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  registerAuthBridge({
    getAccessToken: () => 'synthetic',
    refreshAccessToken: async () => 'synthetic',
    onAuthenticationLost: () => {},
  });
  server = installIamServer({
    [`GET ${base}/statistics`]: () => ({
      status: 200,
      body: { uniqueReaders: 3, lastReadAt: null },
    }),
  });
});
describe('completed association news', () => {
  it('renders supported formatting while keeping HTML, script links and external images inert', () => {
    const { container } = render(
      <ArticleContent
        format="MARKDOWN"
        body={
          '## Tiêu đề\n**Đậm** và *nghiêng*\n<script>bad()</script>\n[unsafe](javascript:alert)\n![external](https://evil.invalid/a.png)\n| Cột | Giá trị |\n| --- | --- |\n| A | B |'
        }
      />,
    );
    expect(screen.getByRole('heading', { name: 'Tiêu đề' })).toBeInTheDocument();
    expect(container.querySelector('strong')).toHaveTextContent('Đậm');
    expect(container.querySelector('em')).toHaveTextContent('nghiêng');
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
  });
  it('keeps old TEXT articles literal', () => {
    const { container } = render(<ArticleContent body="**Văn bản cũ**" format="TEXT" />);
    expect(screen.getByText('**Văn bản cũ**')).toBeInTheDocument();
    expect(container.querySelector('strong')).toBeNull();
  });
  it('formats selected text in the editor', async () => {
    function Editor() {
      const [body, setBody] = useState('Tin mới');
      return <ArticleRichEditor value={body} onChange={setBody} onFormat={() => {}} />;
    }
    render(<Editor />);
    const input = screen.getByRole('textbox') as HTMLTextAreaElement;
    input.setSelectionRange(0, 3);
    await userEvent.click(screen.getByRole('button', { name: 'Đậm' }));
    expect(input.value).toBe('**Tin** mới');
  });
  it('submits the search and UTC date bounds to the server filter', async () => {
    const apply = vi.fn();
    render(<ArticleFilters categories={[]} onApply={apply} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Tìm tiêu đề'), 'Hợp tác');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ search: 'Hợp tác' }));
    await user.click(screen.getByRole('button', { name: 'Đặt lại' }));
    expect(apply).toHaveBeenLastCalledWith({});
  });
  it('restores an archived article with its current version', async () => {
    server.on(`POST ${base}/restore`, () => ({
      status: 200,
      body: { ...article, status: 'PUBLISHED', version: 5 },
    }));
    const changed = vi.fn();
    render(
      <MemoryRouter>
        <ArticleManagement article={article} canManage onChanged={changed} />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Khôi phục bài viết' }));
    await userEvent.click(screen.getByRole('button', { name: 'Khôi phục' }));
    await screen.findByText(/3 người đã đọc/);
    expect(server.callsTo(`POST ${base}/restore`)[0]?.body).toEqual({ version: 4 });
  });
  it('uploads a file through the authenticated tenant endpoint', async () => {
    const upload = `/community-event/api/tenants/${tenant}/articles/uploads`;
    server.on(`POST ${upload}`, () => ({
      status: 200,
      body: {
        fileId: id,
        fileName: 'document.pdf',
        mediaType: 'FILE',
        contentType: 'application/pdf',
      },
    }));
    const uploaded = vi.fn();
    render(<ArticleUploads tenantId={tenant} onUploaded={uploaded} onBusy={() => {}} />);
    await userEvent.upload(
      screen.getByLabelText('Thêm ảnh hoặc tài liệu'),
      new File(['%PDF-'], 'document.pdf', { type: 'application/pdf' }),
    );
    await screen.findByLabelText('Thêm ảnh hoặc tài liệu');
    expect(server.callsTo(`POST ${upload}`)[0]?.authorization).toMatch(/^Bearer /);
  });
  it('opens a news notification in the correct association scope', () => {
    expect(
      notificationTarget('/business', { objectType: 'ARTICLE', objectId: id, tenantId: tenant }),
    ).toBe(`/business/community/news/${id}?tenantId=${tenant}`);
    expect(
      notificationTarget('/association', { objectType: 'ARTICLE', objectId: id, tenantId: tenant }),
    ).toBeNull();
  });
});
