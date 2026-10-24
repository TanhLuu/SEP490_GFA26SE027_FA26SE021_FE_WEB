import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';
import type { KnowledgeDocument } from '@/features/aiAssistant/model/knowledgeContracts';

const tenant = '22222222-2222-4222-8222-222222222222';
const base = '/company-membership/api/association/knowledge-documents';
const policy = '/company-membership/api/association/ai-policy';
const document: KnowledgeDocument = {
  documentId: '33333333-3333-4333-8333-333333333333',
  tenantId: tenant,
  title: 'Quy chế hội viên',
  originalFileName: 'quy-che.docx',
  hasOriginalFile: true,
  status: 'ACTIVE',
  characterCount: 6000,
  pageCount: 2,
  sourceVersion: 1,
  version: 3,
};
function setup(custom = false) {
  const state = {
    documents: [
      { ...document },
      {
        ...document,
        documentId: '44444444-4444-4444-8444-444444444444',
        title: 'Thông báo cũ',
        status: 'INACTIVE',
        failureCode: 'KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE',
      },
    ],
  };
  const server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/tenant-access': () => ({
      status: 200,
      body: {
        scopeType: 'TENANT',
        scopeId: tenant,
        roles: [
          {
            code: custom ? 'FEATURE_OPERATOR' : 'ASSOCIATION_ADMIN',
            type: custom ? 'CUSTOM' : 'SYSTEM',
          },
        ],
        permissions: ['TENANT_FEATURE_CONFIGURE'],
        mfaVerified: true,
      },
    }),
    [`GET ${base}`]: () => ({ status: 200, body: state.documents }),
    [`GET ${base}/limits`]: () => ({
      status: 200,
      body: {
        maxDocumentsPerTenant: 2,
        maxFileBytes: 1024 * 1024,
        maxPages: 8,
        charactersPerPage: 3000,
        allowedFileTypes: ['.txt', '.doc', '.docx'],
      },
    }),
    [`GET ${policy}`]: () => ({
      status: 200,
      body: {
        inherited: true,
        disclaimer: 'Thông tin để tham khảo.',
        noEvidenceMessage: 'Chưa có thông tin phù hợp.',
        version: null,
      },
    }),
    [`GET /platform-tenant/api/tenants/${tenant}/feature-settings`]: () => ({
      status: 200,
      body: { tenantOperational: true, features: [], evaluatedAt: '2026-10-24T00:00:00Z' },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { state, server, storage };
}

it('moves the old document URL into settings, preserves stop/delete actions and reads limits from the API', async () => {
  const { state, server, storage } = setup();
  server.on(`DELETE ${base}/${document.documentId}`, () => {
    state.documents[0] = { ...document, status: 'INACTIVE', version: 4 };
    return { status: 204 };
  });
  const app = renderApp('/association/ai-documents', { storage });
  const table = await screen.findByRole('table', { name: 'Tài liệu hiệp hội dùng cho AI' });
  expect(app.router.state.location).toMatchObject({
    pathname: '/association/settings',
    search: '?tab=documents',
  });
  expect(screen.getByRole('link', { name: 'Tài liệu cho AI' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(screen.queryByRole('link', { name: 'Tài liệu trợ lý AI' })).not.toBeInTheDocument();
  expect(screen.getByText(/2\/2 tài liệu.*1 MB\/tệp.*8 trang quy đổi\/tệp/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tải tài liệu lên' })).toBeDisabled();
  expect(server.callsTo(`GET ${policy}`)).toHaveLength(0);
  expect(
    server.callsTo(`GET /platform-tenant/api/tenants/${tenant}/feature-settings`),
  ).toHaveLength(0);
  const row = within(table).getByRole('row', { name: /Quy chế hội viên/ });
  await app.user.click(within(row).getByRole('button', { name: 'Ngừng dùng' }));
  await waitFor(() => expect(within(row).getByRole('button', { name: 'Bật lại' })).toBeEnabled());
  const stopped = server.callsTo(`DELETE ${base}/${document.documentId}`)[0];
  expect(stopped?.body).toEqual({ version: 3 });
  expect(stopped?.query.get('tenantId')).toBe(tenant);
  const deleting = within(table).getByRole('row', { name: /Thông báo cũ/ });
  expect(within(deleting).queryByRole('button', { name: 'Thay thế' })).not.toBeInTheDocument();
  expect(within(deleting).getByRole('button', { name: 'Thử xóa lại' })).toBeEnabled();
  server.on(`POST ${base}/${document.documentId}/purge`, () => {
    state.documents = state.documents.filter((item) => item.documentId !== document.documentId);
    return { status: 204 };
  });
  await app.user.click(within(row).getByRole('button', { name: 'Xóa' }));
  const confirm = screen.getByRole('dialog', { name: 'Xóa vĩnh viễn tài liệu?' });
  expect(server.callsTo(`POST ${base}/${document.documentId}/purge`)).toHaveLength(0);
  await app.user.click(within(confirm).getByRole('button', { name: 'Xóa vĩnh viễn' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Tải tài liệu lên' })).toBeEnabled(),
  );
  expect(server.callsTo(`POST ${base}/${document.documentId}/purge`)[0]?.body).toEqual({
    version: 4,
  });
  await app.user.click(screen.getByText('Thông báo trong trò chuyện AI'));
  expect(await screen.findByText('Thông tin để tham khảo.')).toBeInTheDocument();
  expect(server.callsTo(`GET ${policy}`)).toHaveLength(1);
});

it('replaces a document with its version and original format instead of creating another document', async () => {
  const { state, server, storage } = setup();
  let uploaded: FormData | undefined;
  const fetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).includes(`/${document.documentId}/versions`)) {
      uploaded = init?.body as FormData;
    }
    return fetch(input, init);
  });
  server.on(`POST ${base}/${document.documentId}/versions`, () => {
    state.documents[0] = { ...document, sourceVersion: 2, version: 4 };
    return { status: 200, body: state.documents[0] };
  });
  const app = renderApp('/association/settings?tab=documents', { storage });
  const table = await screen.findByRole('table', { name: 'Tài liệu hiệp hội dùng cho AI' });
  await app.user.click(
    within(within(table).getByRole('row', { name: /Quy chế hội viên/ })).getByRole('button', {
      name: 'Thay thế',
    }),
  );
  const dialog = screen.getByRole('dialog', { name: 'Thay tài liệu' });
  const input = within(dialog).getByLabelText('File tài liệu');
  expect(input).toHaveAttribute('accept', '.txt,.doc,.docx');
  await userEvent.setup({ applyAccept: false }).upload(input, new File(['invalid'], 'quy-che.pdf'));
  await app.user.click(within(dialog).getByRole('button', { name: 'Tải lên' }));
  expect(await within(dialog).findByText('Loại file chưa được hỗ trợ.')).toBeInTheDocument();
  expect(server.callsTo(`POST ${base}/${document.documentId}/versions`)).toHaveLength(0);
  await app.user.upload(
    input,
    new File(['noi dung moi'], 'quy-che.doc', { type: 'application/msword' }),
  );
  await app.user.click(within(dialog).getByRole('button', { name: 'Tải lên' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(uploaded?.get('version')).toBe('3');
  expect(uploaded?.get('title')).toBe('Quy chế hội viên');
  expect((uploaded?.get('file') as File).name).toBe('quy-che.doc');
  expect(server.callsTo(`POST ${base}`)).toHaveLength(0);
  expect(
    server.callsTo(`POST ${base}/${document.documentId}/versions`)[0]?.query.get('tenantId'),
  ).toBe(tenant);
});

it('keeps feature configuration available to authorized staff without exposing or fetching AA documents', async () => {
  const { server, storage } = setup(true);
  renderApp('/association/settings?tab=documents', { storage });
  expect(await screen.findByText('Gói hiện tại không khai báo tính năng nào.')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Tài liệu cho AI' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('table', { name: 'Tài liệu hiệp hội dùng cho AI' }),
  ).not.toBeInTheDocument();
  expect(
    server.requests.filter((request) => request.path.startsWith(base) || request.path === policy),
  ).toHaveLength(0);
  expect(
    server.callsTo(`GET /platform-tenant/api/tenants/${tenant}/feature-settings`),
  ).toHaveLength(1);
});
