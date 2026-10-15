import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
const mock = vi.hoisted(() => ({ request: vi.fn(), role: 'ASSOCIATION_ADMIN' }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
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
  category: string;
  status: string;
  sourceVersion: number;
  version: number;
  characterCount: number;
  pageCount: number;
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
  mock.role = 'ASSOCIATION_ADMIN';
  fail = false;
  document = {
    documentId: 'document',
    title: 'Quy chế hiệp hội',
    category: 'GUIDE',
    status: 'ACTIVE',
    sourceVersion: 2,
    version: 8,
    characterCount: 100,
    pageCount: 1,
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
      if (url.endsWith('/knowledge-document-categories'))
        return [{ code: 'GUIDE', name: 'Hướng dẫn', status: 'ACTIVE' }];
      if (url === path) return [document];
      return {};
    },
  );
});
it('opens replacement immediately in a focused dialog with the existing document fields', async () => {
  const user = userEvent.setup();
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Thay thế' }));
  const dialog = screen.getByRole('dialog', { name: 'Thay tài liệu' });
  expect(within(dialog).getByLabelText('Tên tài liệu')).toHaveValue('Quy chế hiệp hội');
  expect(within(dialog).getByLabelText('Tên tài liệu')).toHaveFocus();
  expect(within(dialog).getByLabelText('Loại tài liệu')).toHaveValue('GUIDE');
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
