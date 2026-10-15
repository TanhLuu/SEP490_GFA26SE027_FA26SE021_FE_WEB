import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type { AccessContext } from '@/core/auth';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID } from '@tests/mocks/platformFixtures';

const prefix = '/platform-tenant/api/admin/platform/ai';
const generatedId = 'f753d5c3-993f-4b9c-a927-664d8a12c420';
const providerCode = `provider-${generatedId}`;
const modelCode = `model-${generatedId}`;
afterEach(() => vi.restoreAllMocks());
const provider = {
  id: 'b8c00000-0000-4000-8000-000000000001',
  code: 'local',
  displayName: 'Local Ollama',
  providerKind: 'LOCAL',
  adapterType: 'OPENAI_COMPATIBLE',
  baseUrl: 'http://localhost:11434/v1',
  credentialConfigured: false,
  credentialUpdatedAt: null,
  isEnabled: true,
  createdAt: '2026-10-10T00:00:00Z',
  updatedAt: '2026-10-10T00:00:00Z',
};
const adapters = [
  {
    code: 'OPENAI_COMPATIBLE',
    displayName: 'Tương thích OpenAI',
    defaultBaseUrl: null,
    requiresApiKey: false,
    supportsStructuredOutput: true,
    supportsModelList: true,
  },
  {
    code: 'ANTHROPIC',
    displayName: 'Anthropic',
    defaultBaseUrl: 'https://api.anthropic.com',
    requiresApiKey: true,
    supportsStructuredOutput: true,
    supportsModelList: true,
  },
];
const model = {
  id: 'b8c00000-0000-4000-8000-000000000002',
  providerId: provider.id,
  code: 'chat',
  displayName: 'Event Chat',
  providerModelName: 'qwen2.5:3b',
  modelKind: 'CHAT',
  contextWindow: 4096,
  maxOutputTokens: 512,
  isEnabled: true,
  createdAt: provider.createdAt,
  updatedAt: provider.updatedAt,
};
function start(
  path: string,
  handlers: Parameters<typeof installIamServer>[0],
  role: 'SUPER_ADMIN' | 'ASSOCIATION_ADMIN' = 'SUPER_ADMIN',
) {
  const server = installIamServer({
    ...signedInHandlers(),
    [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider] }),
    [`GET ${prefix}/models`]: () => ({ status: 200, body: [] }),
    [`GET ${prefix}/adapters`]: () => ({ status: 200, body: adapters }),
    [`GET ${prefix}/tenants/${TENANT_ID}/model-policy`]: () => ({
      status: 200,
      body: {
        tenantId: TENANT_ID,
        aiModels: null,
        sourcePlanVersionId: null,
        effectiveUntil: null,
      },
    }),
    ...handlers,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  const accessContext: AccessContext =
    role === 'SUPER_ADMIN'
      ? { status: 'resolved', role, scopeType: 'PLATFORM', scopeId: null }
      : { status: 'resolved', role, scopeType: 'TENANT', scopeId: TENANT_ID };
  return { server, ...renderApp(path, { storage, accessContext }) };
}
describe('Super Admin AI management through Platform', () => {
  it('saves provider metadata with a write-only API key and keeps the draft after failure', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(generatedId);
    let fail = true;
    const { user, server } = start('/admin/ai/providers', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [] }),
      [`PUT ${prefix}/providers/${providerCode}`]: () =>
        fail
          ? { status: 503, body: { code: 'AI_ADMIN_UNAVAILABLE' } }
          : { status: 200, body: provider },
    });
    await user.click(await screen.findByRole('button', { name: 'Thêm nhà cung cấp' }));
    expect(screen.queryByLabelText(/Mã định danh/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Biến môi trường/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^API key\s*\*?$/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Tên nhà cung cấp/), 'Hosted AI');
    await user.selectOptions(screen.getByLabelText(/Loại kết nối/), 'REMOTE');
    expect(screen.getByLabelText(/^API key\s*\*?$/)).toHaveAttribute('type', 'password');
    await user.type(screen.getByLabelText(/Địa chỉ API/), 'https://ai.example.test/v1');
    await user.type(screen.getByLabelText(/^API key\s*\*?$/), 'sk-hosted-secret');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(await screen.findByText(/Không thể kết nối dịch vụ AI/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tên nhà cung cấp/)).toHaveValue('Hosted AI');
    expect(screen.getByLabelText(/^API key\s*\*?$/)).toHaveValue('sk-hosted-secret');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    await waitFor(() =>
      expect(screen.queryByLabelText(/Tên nhà cung cấp/)).not.toBeInTheDocument(),
    );
    expect(server.callsTo(`PUT ${prefix}/providers/${providerCode}`)[1]?.body).toEqual({
      displayName: 'Hosted AI',
      adapterType: 'OPENAI_COMPATIBLE',
      providerKind: 'REMOTE',
      baseUrl: 'https://ai.example.test/v1',
      apiKey: 'sk-hosted-secret',
      clearApiKey: false,
      isEnabled: false,
    });
    expect(screen.queryByDisplayValue('sk-hosted-secret')).not.toBeInTheDocument();
    expect(server.requests.every((r) => !r.path.startsWith('/internal/ai'))).toBe(true);
  });
  it('edits a model using its owning provider code and keeps model identity out of editable fields', async () => {
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider] }),
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`PUT ${prefix}/models/chat`]: () => ({ status: 200, body: model }),
    });
    await user.click(await screen.findByRole('button', { name: 'Sửa mô hình' }));
    expect(screen.queryByLabelText(/Mã định danh/)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Tên mô hình\s*\*?$/));
    await user.type(screen.getByLabelText(/^Tên mô hình\s*\*?$/), 'Renamed chat');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(server.callsTo(`PUT ${prefix}/models/chat`)).toHaveLength(1));
    expect(server.callsTo(`PUT ${prefix}/models/chat`)[0]?.body).toMatchObject({
      providerCode: 'local',
      displayName: 'Renamed chat',
      providerModelName: 'qwen2.5:3b',
      modelKind: 'CHAT',
      contextWindow: 4096,
      maxOutputTokens: 512,
      isEnabled: true,
    });
  });
  it('shows tenant usage without requesting or editing legacy configuration', async () => {
    const period = {
      periodStart: '2026-10-10T00:00:00Z',
      periodEnd: '2026-10-11T00:00:00Z',
      budget: 10000,
      usedTokens: 23,
      reservedTokens: 7,
      remainingTokens: 9970,
      unlimited: false,
      resetAt: '2026-10-11T00:00:00Z',
    };
    const { server } = start(`/admin/ai/statistics/${TENANT_ID}`, {
      [`GET ${prefix}/tenants/${TENANT_ID}/token-usage`]: () => ({
        status: 200,
        body: {
          tenantId: TENANT_ID,
          daily: period,
          monthly: period,
          policyConfigured: true,
          models: [],
          accountedTokensAllTime: 23,
        },
      }),
    });
    await screen.findByRole('heading', { name: 'Token trong ngày (UTC)' });
    expect(screen.getAllByText('9.970')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument();
    expect(server.requests.some((r) => r.path.includes('/configuration'))).toBe(false);
  });
  it('blocks Association Admin from AI administration before any bridge request', async () => {
    const { server } = start('/admin/ai/providers', {}, 'ASSOCIATION_ADMIN');
    await screen.findByText('Bạn không có quyền truy cập trang này.');
    expect(screen.queryByRole('heading', { name: 'Provider AI' })).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${prefix}/providers`)).toHaveLength(0);
  });
});

describe('Read-only AI connection checks', () => {
  it('checks the stored provider without saving a dirty draft or requesting generation', async () => {
    const { user, server } = start('/admin/ai/providers', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider] }),
      [`POST ${prefix}/providers/local/test`]: () => ({
        status: 200,
        body: {
          success: true,
          code: 'AI_CONNECTION_OK',
          providerCode: 'local',
          modelCode: null,
          modelAvailable: null,
          checkedAt: provider.createdAt,
        },
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Sửa nhà cung cấp' }));
    const draft = screen.getByLabelText(/Tên nhà cung cấp/);
    await user.clear(draft);
    await user.type(draft, 'Unsaved draft');
    await user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Kết nối thành công');
    expect(draft).toHaveValue('Unsaved draft');
    expect(server.callsTo(`POST ${prefix}/providers/local/test`)[0]?.body).toEqual({});
    expect(server.callsTo(`PUT ${prefix}/providers/local`)).toHaveLength(0);
  });
  it('includes the provider code when checking a scoped model and displays failure safely', async () => {
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider] }),
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`POST ${prefix}/models/chat/test`]: () => ({
        status: 200,
        body: {
          success: false,
          code: 'AI_CONNECTION_MODEL_NOT_FOUND',
          providerCode: 'local',
          modelCode: 'chat',
          modelAvailable: false,
          checkedAt: provider.createdAt,
        },
      }),
    });
    const modelPanel = await screen.findByRole('region', { name: 'Mô hình của Local Ollama' });
    const check = within(modelPanel).getByRole('button', { name: 'Kiểm tra kết nối' });
    await waitFor(() => expect(check).toBeEnabled());
    await user.click(check);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Không tìm thấy mô hình tại nhà cung cấp.',
    );
    expect(server.callsTo(`POST ${prefix}/models/chat/test`)[0]?.body).toEqual({
      providerCode: 'local',
    });
  });
});

it('shows global model statistics and links to tenant usage without editable configuration', async () => {
  const { server } = start('/admin/ai/statistics', {
    [`GET ${prefix}/statistics`]: () => ({
      status: 200,
      body: {
        models: [
          {
            providerCode: 'local',
            modelCode: 'chat',
            displayName: 'Event Chat',
            requests: 4,
            succeeded: 3,
            failed: 1,
            inputTokens: 100,
            outputTokens: 50,
            totalTokens: 150,
          },
        ],
        accountedTokensAllTime: 200,
      },
    }),
    'GET /platform-tenant/api/admin/tenants': () => ({
      status: 200,
      body: {
        items: [{ tenantId: TENANT_ID, legalName: 'Hiệp hội A', status: 'ACTIVE' }],
        totalCount: 1,
      },
    }),
  });
  await screen.findByText('Event Chat');
  expect(screen.getByText('200')).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: 'Xem chi tiết token' })).toHaveAttribute(
    'href',
    `/admin/ai/statistics/${TENANT_ID}`,
  );
  expect(screen.queryByLabelText('Provider / Model mặc định')).not.toBeInTheDocument();
  expect(server.requests.some((r) => r.path.includes('/configuration'))).toBe(false);
});

describe('Provider and model workspace', () => {
  it('scopes models and creates a model for the selected provider', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(generatedId);
    const second = {
      ...provider,
      id: 'b8c00000-0000-4000-8000-000000000003',
      code: 'second',
      displayName: 'Second provider',
    };
    const secondModel = {
      ...model,
      id: 'b8c00000-0000-4000-8000-000000000004',
      providerId: second.id,
      displayName: 'Second chat',
    };
    const { user, server } = start('/admin/ai/providers', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider, second] }),
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model, secondModel] }),
      [`PUT ${prefix}/models/${modelCode}`]: () => ({ status: 200, body: secondModel }),
    });
    const secondLink = await screen.findByRole('link', { name: 'Second provider' });
    expect(secondLink).toHaveAttribute('href', '/admin/ai/providers/second');
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
    expect(screen.queryByText('Second chat')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm mô hình' })).not.toBeInTheDocument();
    await user.click(secondLink);
    await screen.findByRole('heading', { name: 'Second provider' });
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
    expect(screen.getByText('Second chat')).toBeInTheDocument();
    const info = screen.getByRole('region', { name: 'Thông tin nhà cung cấp' });
    expect(within(info).getByText(second.baseUrl)).toBeInTheDocument();
    expect(within(info).getByText('Tương thích OpenAI')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Danh sách nhà cung cấp' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm mô hình' }));
    expect(
      within(screen.getByRole('dialog')).queryByRole('combobox', { name: /^Nhà cung cấp/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mã định danh/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Tên mô hình\s*\*?$/), 'New chat');
    await user.type(screen.getByLabelText(/Tên mô hình tại nhà cung cấp/), 'qwen2.5:7b');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    await waitFor(() =>
      expect(server.callsTo(`PUT ${prefix}/models/${modelCode}`)).toHaveLength(1),
    );
    expect(server.callsTo(`PUT ${prefix}/models/${modelCode}`)[0]?.body).toMatchObject({
      providerCode: 'second',
    });
  });

  it('confirms scoped deletion, keeps an in-use model and reports the blocker', async () => {
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`DELETE ${prefix}/models/chat`]: () => ({
        status: 409,
        body: { code: 'AI_ADMIN_PACKAGE_REFERENCE' },
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Xóa mô hình Event Chat' }));
    expect(server.callsTo(`DELETE ${prefix}/models/chat`)).toHaveLength(0);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    await waitFor(() => expect(server.callsTo(`DELETE ${prefix}/models/chat`)).toHaveLength(1));
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([input]) => String(input).includes('/models/chat?providerCode=local')),
    ).toBe(true);
    expect(await within(screen.getByRole('dialog')).findByText(/gói dịch vụ/)).toBeInTheDocument();
    expect(screen.getByText('Event Chat')).toBeInTheDocument();
  });

  it('removes an unused provider only after confirmation and refreshes the list', async () => {
    let deleted = false;
    const { user, server } = start('/admin/ai/providers', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: deleted ? [] : [provider] }),
      [`DELETE ${prefix}/providers/local`]: () => {
        deleted = true;
        return { status: 200, body: { deleted: true } };
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Xóa nhà cung cấp Local Ollama' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(server.callsTo(`DELETE ${prefix}/providers/local`)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Xóa nhà cung cấp Local Ollama' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    await screen.findByText('Chưa có nhà cung cấp AI');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Provider detail navigation', () => {
  it('opens a provider directly and returns to the list without showing unrelated models', async () => {
    const other = {
      ...provider,
      id: 'b8c00000-0000-4000-8000-000000000006',
      code: 'other',
      displayName: 'Other provider',
    };
    const otherModel = {
      ...model,
      id: 'b8c00000-0000-4000-8000-000000000007',
      providerId: other.id,
      displayName: 'Other chat',
    };
    const { user } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider, other] }),
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model, otherModel] }),
    });
    await screen.findByRole('heading', { name: 'Local Ollama' });
    expect(screen.getByText('Event Chat')).toBeInTheDocument();
    expect(screen.queryByText('Other chat')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Quay lại danh sách nhà cung cấp' }));
    const next = await screen.findByRole('link', { name: 'Other provider' });
    expect(
      screen.queryByRole('region', { name: 'Thông tin nhà cung cấp' }),
    ).not.toBeInTheDocument();
    await user.click(next);
    await screen.findByText('Other chat');
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
  });

  it('does not fall back to another provider when the requested provider does not exist', async () => {
    start('/admin/ai/providers/missing', {
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
    });
    await screen.findByText('Không tìm thấy nhà cung cấp');
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm mô hình' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa nhà cung cấp' })).not.toBeInTheDocument();
  });

  it('returns to the provider list after deleting the provider from its detail page', async () => {
    let deleted = false;
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: deleted ? [] : [provider] }),
      [`DELETE ${prefix}/providers/local`]: () => {
        deleted = true;
        return { status: 200, body: { deleted: true } };
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Xóa nhà cung cấp Local Ollama' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    await screen.findByText('Chưa có nhà cung cấp AI');
    expect(screen.getByRole('heading', { name: 'Nhà cung cấp và mô hình AI' })).toBeInTheDocument();
    expect(server.callsTo(`DELETE ${prefix}/providers/local`)).toHaveLength(1);
  });
});

describe('Provider connection-specific fields', () => {
  it('keeps other drafts when switching connection kind and offers protocols from the AI Service', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(generatedId);
    const { user, server } = start('/admin/ai/providers', {
      [`PUT ${prefix}/providers/${providerCode}`]: () => ({ status: 200, body: provider }),
    });
    await user.click(await screen.findByRole('button', { name: 'Thêm nhà cung cấp' }));
    expect(screen.queryByLabelText(/Mã định danh/)).not.toBeInTheDocument();
    const protocol = screen.getByRole('combobox', { name: /Giao thức API/ });
    expect(
      within(protocol)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(expect.arrayContaining(['Tương thích OpenAI', 'Anthropic']));
    await user.type(screen.getByLabelText(/Tên nhà cung cấp/), 'Internal AI');
    await user.type(screen.getByLabelText(/Địa chỉ API/), 'http://localhost:11434/v1');
    await user.selectOptions(screen.getByLabelText(/Loại kết nối/), 'REMOTE');
    await user.selectOptions(screen.getByLabelText(/Loại kết nối/), 'LOCAL');
    expect(screen.getByLabelText(/Tên nhà cung cấp/)).toHaveValue('Internal AI');
    expect(screen.getByLabelText(/Địa chỉ API/)).toHaveValue('http://localhost:11434/v1');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    await waitFor(() =>
      expect(server.callsTo(`PUT ${prefix}/providers/${providerCode}`)).toHaveLength(1),
    );
    expect(server.callsTo(`PUT ${prefix}/providers/${providerCode}`)[0]?.body).toEqual({
      displayName: 'Internal AI',
      providerKind: 'LOCAL',
      adapterType: 'OPENAI_COMPATIBLE',
      baseUrl: 'http://localhost:11434/v1',
      apiKey: null,
      clearApiKey: false,
      isEnabled: false,
    });
  });

  it('requires an API key for Anthropic and falls back to its default address', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(generatedId);
    const { user, server } = start('/admin/ai/providers', {
      [`PUT ${prefix}/providers/${providerCode}`]: () => ({ status: 200, body: provider }),
    });
    await user.click(await screen.findByRole('button', { name: 'Thêm nhà cung cấp' }));
    await user.type(screen.getByLabelText(/Tên nhà cung cấp/), 'Claude');
    await user.selectOptions(screen.getByRole('combobox', { name: /Giao thức API/ }), 'ANTHROPIC');
    await user.selectOptions(screen.getByLabelText(/Loại kết nối/), 'REMOTE');
    await user.selectOptions(screen.getByLabelText(/Trạng thái vận hành/), 'true');
    expect(
      screen.getByText(/Để trống để dùng địa chỉ mặc định: https:\/\/api\.anthropic\.com/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(await screen.findByText(/Giao thức này cần API key/)).toBeInTheDocument();
    expect(server.requests.some((r) => r.method === 'PUT')).toBe(false);
    await user.type(screen.getByLabelText(/^API key\s*\*?$/), 'sk-ant-test');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    await waitFor(() =>
      expect(server.callsTo(`PUT ${prefix}/providers/${providerCode}`)).toHaveLength(1),
    );
    expect(server.callsTo(`PUT ${prefix}/providers/${providerCode}`)[0]?.body).toEqual({
      displayName: 'Claude',
      adapterType: 'ANTHROPIC',
      providerKind: 'REMOTE',
      baseUrl: 'https://api.anthropic.com',
      apiKey: 'sk-ant-test',
      clearApiKey: false,
      isEnabled: true,
    });
  });

  it('rejects HTTP for Remote before making any provider mutation', async () => {
    const { user, server } = start('/admin/ai/providers', {});
    await user.click(await screen.findByRole('button', { name: 'Thêm nhà cung cấp' }));
    await user.type(screen.getByLabelText(/Tên nhà cung cấp/), 'External AI');
    await user.selectOptions(screen.getByLabelText(/Loại kết nối/), 'REMOTE');
    await user.type(screen.getByLabelText(/Địa chỉ API/), 'http://ai.example.test/v1');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(
      await screen.findByText('Dịch vụ bên ngoài phải dùng địa chỉ HTTPS.'),
    ).toBeInTheDocument();
    expect(server.requests.some((r) => r.method === 'PUT')).toBe(false);
  });

  it('never shows a stored key and keeps it when the field is left blank on edit', async () => {
    const remote = {
      ...provider,
      providerKind: 'REMOTE',
      baseUrl: 'https://ai.example.test/v1',
      credentialConfigured: true,
      credentialUpdatedAt: '2026-10-11T00:00:00Z',
    };
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [remote] }),
      [`PUT ${prefix}/providers/local`]: () => ({ status: 200, body: remote }),
    });
    expect(await screen.findByText(/^Đã lưu/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sửa nhà cung cấp' }));
    expect(screen.getByLabelText(/^API key\s*\*?$/)).toHaveValue('');
    expect(screen.getByText(/Đã lưu API key. Để trống để giữ nguyên/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Mã định danh/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(server.callsTo(`PUT ${prefix}/providers/local`)).toHaveLength(1));
    expect(server.callsTo(`PUT ${prefix}/providers/local`)[0]?.body).toMatchObject({
      apiKey: null,
      clearApiKey: false,
      adapterType: 'OPENAI_COMPATIBLE',
    });
    expect(server.callsTo(`PUT ${prefix}/providers/local`)[0]?.body).not.toHaveProperty(
      'secretReference',
    );
  });
});

it('filters tenant statistics through Backend and resets pagination when changing status', async () => {
  const { user, server } = start('/admin/ai/statistics', {
    [`GET ${prefix}/statistics`]: () => ({
      status: 200,
      body: { models: [], accountedTokensAllTime: 0 },
    }),
    'GET /platform-tenant/api/admin/tenants': () => ({
      status: 200,
      body: {
        items: [
          { tenantId: TENANT_ID, tenantCode: 'AA', legalName: 'Hiệp hội A', status: 'ACTIVE' },
        ],
        totalCount: 21,
      },
    }),
  });
  await screen.findByText('Hiệp hội A');
  expect(screen.queryByPlaceholderText(/Tìm theo tên hiệp hội/)).not.toBeInTheDocument();
  const next = screen.getByRole('button', { name: 'Trang sau' });
  await user.click(next);
  await waitFor(() =>
    expect(server.callsTo('GET /platform-tenant/api/admin/tenants')).toHaveLength(2),
  );
  await waitFor(() => expect(next).toBeDisabled());
  await user.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái hiệp hội' }), 'CLOSED');
  await waitFor(() =>
    expect(server.callsTo('GET /platform-tenant/api/admin/tenants')).toHaveLength(3),
  );
  const urls = vi
    .mocked(fetch)
    .mock.calls.map(([input]) => new URL(String(input), 'https://localhost'));
  const request = urls
    .filter((url) => url.pathname === '/platform-tenant/api/admin/tenants')
    .at(-1);
  expect(request?.searchParams.get('status')).toBe('CLOSED');
  expect(request?.searchParams.get('page')).toBe('1');
});

it('clears a stored API key only when removal is chosen explicitly', async () => {
  const remote = {
    ...provider,
    providerKind: 'REMOTE',
    baseUrl: 'https://ai.example.test/v1',
    credentialConfigured: true,
    credentialUpdatedAt: '2026-10-11T00:00:00Z',
  };
  const { user, server } = start('/admin/ai/providers/local', {
    [`GET ${prefix}/providers`]: () => ({ status: 200, body: [remote] }),
    [`PUT ${prefix}/providers/local`]: () => ({ status: 200, body: remote }),
  });
  await user.click(await screen.findByRole('button', { name: 'Sửa nhà cung cấp' }));
  await user.selectOptions(screen.getByLabelText(/API key đã lưu/), 'true');
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(server.callsTo(`PUT ${prefix}/providers/local`)).toHaveLength(1));
  expect(server.callsTo(`PUT ${prefix}/providers/local`)[0]?.body).toMatchObject({
    apiKey: null,
    clearApiKey: true,
  });
  expect(server.callsTo(`PUT ${prefix}/providers/local`)[0]?.body).not.toHaveProperty(
    'secretReference',
  );
});

it('syncs a tenant AI entitlement on demand from the tenant statistics page', async () => {
  const period = {
    periodStart: '2026-10-10T00:00:00Z',
    periodEnd: '2026-10-11T00:00:00Z',
    budget: null,
    usedTokens: 0,
    reservedTokens: 0,
    remainingTokens: null,
    unlimited: true,
    resetAt: '2026-10-11T00:00:00Z',
  };
  const { user, server } = start(`/admin/ai/statistics/${TENANT_ID}`, {
    [`GET ${prefix}/tenants/${TENANT_ID}/token-usage`]: () => ({
      status: 200,
      body: {
        tenantId: TENANT_ID,
        daily: period,
        monthly: period,
        policyConfigured: false,
        models: [],
        accountedTokensAllTime: 0,
      },
    }),
    [`POST ${prefix}/entitlements/sync`]: () => ({ status: 200, body: { sent: 1 } }),
  });
  await user.click(await screen.findByRole('button', { name: 'Đồng bộ quyền dùng AI' }));
  expect(await screen.findByText(/Đã đồng bộ quyền dùng AI/)).toBeInTheDocument();
  expect(server.callsTo(`POST ${prefix}/entitlements/sync`)).toHaveLength(1);
  const url = vi
    .mocked(fetch)
    .mock.calls.map(([input]) => new URL(String(input), 'https://localhost'))
    .find((u) => u.pathname === `${prefix}/entitlements/sync`);
  expect(url?.searchParams.get('tenantId')).toBe(TENANT_ID);
});

it('loads provider model identifiers into the model form without exposing internal routes', async () => {
  const { user, server } = start('/admin/ai/providers/local', {
    [`GET ${prefix}/providers/local/available-models`]: () => ({
      status: 200,
      body: {
        success: true,
        code: 'AI_CONNECTION_OK',
        providerCode: 'local',
        models: ['qwen', 'embed'],
      },
    }),
  });
  await user.click(await screen.findByRole('button', { name: 'Thêm mô hình' }));
  const select = await screen.findByRole('combobox', { name: /Tên mô hình tại nhà cung cấp/ });
  await user.selectOptions(select, 'embed');
  expect(select).toHaveValue('embed');
  expect(server.callsTo(`GET ${prefix}/providers/local/available-models`)).toHaveLength(1);
  expect(server.requests.every((r) => !r.path.startsWith('/internal/ai'))).toBe(true);
});

describe('One provider model with separate Chat and Embedding configurations', () => {
  it('allows an embedding configuration for the provider model already used for chat', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(generatedId);
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`GET ${prefix}/providers/local/available-models`]: () => ({
        status: 200,
        body: { success: true, models: [model.providerModelName] },
      }),
      [`PUT ${prefix}/models/${modelCode}`]: () => ({
        status: 200,
        body: { ...model, code: modelCode, modelKind: 'EMBEDDING' },
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Thêm mô hình' }));
    await user.type(screen.getByLabelText(/^Tên mô hình\s*\*?$/), 'Shared embedding');
    await user.selectOptions(
      await screen.findByRole('combobox', { name: /Tên mô hình tại nhà cung cấp/ }),
      model.providerModelName,
    );
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(
      await screen.findByText(/Mô hình này đã có cấu hình cho chức năng đã chọn/),
    ).toBeInTheDocument();
    expect(server.callsTo(`PUT ${prefix}/models/${modelCode}`)).toHaveLength(0);
    await user.selectOptions(screen.getByLabelText(/Chức năng mô hình/), 'EMBEDDING');
    expect(screen.getByLabelText(/^Tên mô hình\s*\*?$/)).toHaveValue('Shared embedding');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    await waitFor(() =>
      expect(server.callsTo(`PUT ${prefix}/models/${modelCode}`)).toHaveLength(1),
    );
    expect(server.callsTo(`PUT ${prefix}/models/${modelCode}`)[0]?.body).toMatchObject({
      providerModelName: model.providerModelName,
      modelKind: 'EMBEDDING',
      providerCode: 'local',
    });
  });

  it('keeps the current model and other options visible when the current name is absent from discovery', async () => {
    const { user } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`GET ${prefix}/providers/local/available-models`]: () => ({
        status: 200,
        body: { success: true, models: ['another-model'] },
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Sửa mô hình' }));
    const select = await screen.findByRole('combobox', { name: /Tên mô hình tại nhà cung cấp/ });
    expect(select).toHaveValue(model.providerModelName);
    expect(within(select).getByRole('option', { name: 'another-model' })).toBeInTheDocument();
    await user.selectOptions(select, 'another-model');
    expect(screen.getByRole('combobox', { name: /Tên mô hình tại nhà cung cấp/ })).toHaveValue(
      'another-model',
    );
  });

  it('shows unsupported-kind errors and preserves the draft for correction', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(generatedId);
    const { user } = start('/admin/ai/providers/local', {
      [`PUT ${prefix}/models/${modelCode}`]: () => ({
        status: 400,
        body: { code: 'AI_ADMIN_MODEL_KIND_UNSUPPORTED' },
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Thêm mô hình' }));
    await user.type(screen.getByLabelText(/^Tên mô hình\s*\*?$/), 'Wrong embedding');
    await user.type(screen.getByLabelText(/Tên mô hình tại nhà cung cấp/), 'chat-only');
    await user.selectOptions(screen.getByLabelText(/Chức năng mô hình/), 'EMBEDDING');
    await user.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(
      await screen.findByText(/Mô hình hoặc giao thức không hỗ trợ chức năng đã chọn/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Tên mô hình\s*\*?$/)).toHaveValue('Wrong embedding');
    expect(screen.getByLabelText(/Chức năng mô hình/)).toHaveValue('EMBEDDING');
  });

  it.each([true, null])(
    'reports verified versus unknown model capabilities (%s)',
    async (supported) => {
      const { user } = start('/admin/ai/providers/local', {
        [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
        [`POST ${prefix}/models/chat/test`]: () => ({
          status: 200,
          body: {
            success: true,
            code: 'AI_CONNECTION_OK',
            providerCode: 'local',
            modelCode: 'chat',
            modelAvailable: true,
            modelKindSupported: supported,
            checkedAt: provider.createdAt,
          },
        }),
      });
      await user.click(
        within(await screen.findByRole('region', { name: 'Mô hình của Local Ollama' })).getByRole(
          'button',
          { name: 'Kiểm tra kết nối' },
        ),
      );
      expect(
        await screen.findByText(
          supported
            ? 'Mô hình hỗ trợ chức năng đã chọn.'
            : 'Đã tìm thấy mô hình; chưa xác minh được chức năng hỗ trợ.',
        ),
      ).toBeInTheDocument();
    },
  );
});
