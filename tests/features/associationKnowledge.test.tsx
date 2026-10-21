import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
const mock = vi.hoisted(() => ({ request: vi.fn(), download: vi.fn(), role: 'ASSOCIATION_ADMIN' }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request, apiDownload: mock.download }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    accessContext: { status: 'resolved', role: mock.role, scopeType: 'TENANT', scopeId: 'tenant' },
  }),
}));
vi.mock('@/features/tenant', () => ({ useTenantId: () => 'tenant' }));
import { KnowledgeDocumentsPage } from '@/features/aiAssistant/pages/KnowledgeDocumentsPage';
const path = '/company-membership/api/association/knowledge-documents';
const policyPath = '/company-membership/api/association/ai-policy';
let document: {
  documentId: string;
  title: string;
  status: string;
  sourceVersion: number;
  version: number;
  characterCount: number;
  pageCount: number;
  originalFileName: string;
  hasOriginalFile: boolean;
};
let policy: {
  disclaimer: string;
  noEvidenceMessage: string;
  inherited: boolean;
  version: number | null;
};
let fail: boolean;
beforeEach(() => {
  mock.request.mockReset();
  mock.download.mockReset();
  mock.role = 'ASSOCIATION_ADMIN';
  fail = false;
  document = {
    documentId: 'document',
    title: 'Quy chế hiệp hội',
    status: 'ACTIVE',
    sourceVersion: 2,
    version: 8,
    characterCount: 100,
    pageCount: 1,
    originalFileName: 'Quy chế hội viên.docx',
    hasOriginalFile: true,
  };
  policy = {
    disclaimer: 'Lưu ý mặc định',
    noEvidenceMessage: 'Chưa tìm thấy thông tin',
    inherited: true,
    version: null,
  };
  mock.request.mockImplementation(
    async (url: string, options?: { method?: string; body?: unknown; query?: unknown }) => {
      if (options?.method === 'DELETE' && url === path + '/document') {
        expect(options.body).toEqual({ version: document.version });
        expect(options.query).toEqual({ tenantId: 'tenant' });
        document = { ...document, status: 'INACTIVE', version: document.version + 1 };
        return document;
      }
      if (options?.method === 'POST' && url === path + '/document/activate') {
        if (fail)
          throw new AppError({
            category: 'server',
            status: 503,
            code: 'AI_DOCUMENT_SYNC_UNAVAILABLE',
          });
        expect(options.body).toEqual({ version: document.version });
        expect(options.query).toEqual({ tenantId: 'tenant' });
        document = { ...document, status: 'ACTIVE', version: document.version + 1 };
        return document;
      }
      if (url === policyPath && options?.method === 'PUT') {
        if (fail)
          throw new AppError({ category: 'validation', status: 400, code: 'INVALID_AI_POLICY' });
        expect(options.query).toEqual({ tenantId: 'tenant' });
        policy = { ...(options.body as typeof policy), inherited: false, version: 1 };
        return policy;
      }
      if (url === policyPath) return policy;
      if (url.endsWith('/limits'))
        return {
          maxFileBytes: 10000,
          maxDocumentsPerTenant: 1,
          maxPages: 15,
          allowedFileTypes: ['.txt', '.docx'],
        };
      if (url === path) return [document];
      return {};
    },
  );
});
it('downloads the original file with its server-provided name through the authenticated tenant API', async () => {
  const user = userEvent.setup();
  const blob = new Blob(['original bytes'], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  mock.download.mockResolvedValue({ blob, fileName: 'Quy chế hội viên.docx' });
  const createUrl = vi.fn(() => 'blob:knowledge-download');
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createUrl });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    expect(this.download).toBe('Quy chế hội viên.docx');
    expect(this.href).toBe('blob:knowledge-download');
  });
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Tải tệp gốc' }));
  expect(mock.download).toHaveBeenCalledWith(
    path + '/document/download',
    expect.objectContaining({ authenticated: true, query: { tenantId: 'tenant' } }),
  );
  expect(createUrl).toHaveBeenCalledWith(blob);
  expect(click).toHaveBeenCalledTimes(1);
});
it('explains why a legacy document cannot be downloaded instead of converting its extracted text', async () => {
  document.hasOriginalFile = false;
  render(<KnowledgeDocumentsPage />);
  expect(await screen.findByText(/Chưa có tệp gốc để tải xuống/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tải tệp gốc' })).toBeDisabled();
  expect(mock.download).not.toHaveBeenCalled();
});
it('reports download errors and lets the administrator retry', async () => {
  const user = userEvent.setup();
  mock.download.mockRejectedValue(new AppError({ category: 'forbidden', status: 403 }));
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Tải tệp gốc' }));
  expect(
    await screen.findByText('Bạn không có quyền tải tài liệu của hiệp hội này.'),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tải tệp gốc' })).toBeEnabled();
});
it('opens replacement immediately in a focused dialog with the existing document fields', async () => {
  const user = userEvent.setup();
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Thay thế' }));
  const dialog = screen.getByRole('dialog', { name: 'Thay tài liệu' });
  expect(within(dialog).getByLabelText('Tên tài liệu')).toHaveValue('Quy chế hiệp hội');
  expect(within(dialog).getByLabelText('Tên tài liệu')).toHaveFocus();
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
it('can deactivate and reactivate the same document using the fresh concurrency version', async () => {
  const user = userEvent.setup();
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Ngừng sử dụng' }));
  await user.click(await screen.findByRole('button', { name: 'Kích hoạt lại' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Ngừng sử dụng' })).toBeEnabled());
  expect(document.status).toBe('ACTIVE');
  expect(document.version).toBe(10);
  expect(document.sourceVersion).toBe(2);
});
it('keeps a retry path after an activation dependency failure', async () => {
  document.status = 'INACTIVE';
  fail = true;
  const user = userEvent.setup();
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Kích hoạt lại' }));
  expect(await screen.findByText(/Chưa kết nối được với AI/)).toBeVisible();
  fail = false;
  await user.click(screen.getByRole('button', { name: 'Tải lại dữ liệu' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Kích hoạt lại' })).toBeEnabled());
  await user.click(screen.getByRole('button', { name: 'Kích hoạt lại' }));
  await waitFor(() => expect(document.status).toBe('ACTIVE'));
});
it('opens policy editing in a dialog and keeps corrected text after save failure', async () => {
  const user = userEvent.setup();
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Chỉnh sửa thông báo' }));
  const dialog = screen.getByRole('dialog', { name: 'Chỉnh sửa thông báo AI' });
  const field = within(dialog).getByLabelText('Lưu ý khi sử dụng câu trả lời AI');
  await user.clear(field);
  await user.type(field, 'Nội dung riêng của hiệp hội');
  fail = true;
  await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() =>
    expect(within(dialog).getByRole('button', { name: 'Tải lại dữ liệu' })).toBeVisible(),
  );
  expect(field).toHaveValue('Nội dung riêng của hiệp hội');
  fail = false;
  await user.click(within(dialog).getByRole('button', { name: 'Tải lại dữ liệu' }));
  await waitFor(() =>
    expect(within(dialog).getByRole('button', { name: 'Lưu thay đổi' })).toBeEnabled(),
  );
  await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByText('Nội dung riêng của hiệp hội')).toBeVisible();
});
it.each(['SUPER_ADMIN', 'BUSINESS_OWNER', 'CUSTOM'])(
  'does not request knowledge administration for %s',
  (role) => {
    mock.role = role;
    render(<KnowledgeDocumentsPage />);
    expect(screen.getByText(/Chỉ quản trị hiệp hội/)).toBeVisible();
    expect(mock.request).not.toHaveBeenCalled();
  },
);
function withPurge(fails = false) {
  const base = mock.request.getMockImplementation();
  if (!base) throw new Error('request mock is not set up');
  let purged = false;
  mock.request.mockImplementation(
    async (url: string, options?: { method?: string; body?: unknown; query?: unknown }) => {
      if (options?.method === 'POST' && url === path + '/document/purge') {
        expect(options.body).toEqual({ version: document.version });
        expect(options.query).toEqual({ tenantId: 'tenant' });
        if (fails)
          throw new AppError({
            category: 'server',
            status: 503,
            code: 'KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE',
          });
        purged = true;
        return undefined;
      }
      if (url === path && !options?.method) return purged ? [] : [document];
      return base(url, options);
    },
  );
}
it('deletes a document permanently only after confirmation and frees its place', async () => {
  const user = userEvent.setup();
  withPurge();
  render(<KnowledgeDocumentsPage />);
  expect(await screen.findByRole('button', { name: 'Tải tài liệu lên' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(/Không thể khôi phục/)).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
  expect(mock.request).not.toHaveBeenCalledWith(path + '/document/purge', expect.anything());
  await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));
  await user.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa vĩnh viễn' }),
  );
  expect(await screen.findByText('Chưa có tài liệu.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tải tài liệu lên' })).toBeEnabled();
});
it('shows an unfinished deletion, hides other changes and lets the administrator retry', async () => {
  const user = userEvent.setup();
  Object.assign(document, {
    status: 'INACTIVE',
    failureCode: 'KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE',
  });
  withPurge();
  render(<KnowledgeDocumentsPage />);
  expect(await screen.findByText(/Xóa chưa hoàn tất/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Thay thế' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Kích hoạt lại' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Thử xóa lại' }));
  expect(await screen.findByText('Chưa có tài liệu.')).toBeVisible();
});
it('never reports a deletion as done when the AI could not remove the data', async () => {
  const user = userEvent.setup();
  withPurge(true);
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Xóa vĩnh viễn' }));
  await user.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa vĩnh viễn' }),
  );
  expect(await screen.findByText(/Chưa xóa xong tài liệu/)).toBeVisible();
  expect(screen.queryByText('Chưa có tài liệu.')).toBeNull();
});
