import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type { AccessContext } from '@/core/auth';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID } from '@tests/mocks/platformFixtures';

const prefix = '/platform-tenant/api/admin/platform/ai';
const provider = {
  id: 'b8c00000-0000-4000-8000-000000000001',
  code: 'local',
  displayName: 'Local Ollama',
  providerKind: 'LOCAL',
  adapterType: 'OPENAI_COMPATIBLE',
  baseUrl: 'http://localhost:11434/v1',
  secretReference: null,
  isEnabled: true,
  createdAt: '2026-10-10T00:00:00Z',
  updatedAt: '2026-10-10T00:00:00Z',
};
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
  it('saves provider metadata through Gateway, keeps the draft after failure and never accepts a plaintext key', async () => {
    let fail = true;
    const { user, server } = start('/admin/ai/providers', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [] }),
      [`PUT ${prefix}/providers/remote`]: () =>
        fail
          ? { status: 503, body: { code: 'AI_ADMIN_UNAVAILABLE' } }
          : { status: 200, body: provider },
    });
    await user.click(await screen.findByRole('button', { name: 'Thêm provider' }));
    await user.type(screen.getByLabelText(/Mã định danh/), 'remote');
    await user.type(screen.getByLabelText(/Tên provider/), 'Hosted AI');
    await user.selectOptions(screen.getByLabelText(/Loại provider/), 'REMOTE');
    await user.type(screen.getByLabelText(/Địa chỉ API provider/), 'https://ai.example.test/v1');
    await user.type(
      screen.getByLabelText(/Tham chiếu khóa truy cập/),
      'not-an-environment-reference',
    );
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(server.callsTo(`PUT ${prefix}/providers/remote`)).toHaveLength(0);
    await user.clear(screen.getByLabelText(/Tham chiếu khóa truy cập/));
    await user.type(screen.getByLabelText(/Tham chiếu khóa truy cập/), 'env://HOSTED_AI_KEY');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText(/Không thể kết nối dịch vụ AI/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tên provider/)).toHaveValue('Hosted AI');
    expect(screen.getByLabelText(/Tham chiếu khóa truy cập/)).toHaveValue('env://HOSTED_AI_KEY');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(screen.queryByLabelText(/Tên provider/)).not.toBeInTheDocument());
    expect(server.callsTo(`PUT ${prefix}/providers/remote`)[1]?.body).toEqual({
      displayName: 'Hosted AI',
      providerKind: 'REMOTE',
      adapterType: 'OPENAI_COMPATIBLE',
      baseUrl: 'https://ai.example.test/v1',
      secretReference: 'env://HOSTED_AI_KEY',
      isEnabled: false,
    });
    expect(server.requests.every((r) => !r.path.startsWith('/internal/ai'))).toBe(true);
  });
  it('edits a model using its owning provider code and keeps model identity out of editable fields', async () => {
    const { user, server } = start('/admin/ai/providers/local', {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider] }),
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`PUT ${prefix}/models/chat`]: () => ({ status: 200, body: model }),
    });
    await user.click(await screen.findByRole('button', { name: 'Sửa model' }));
    expect(screen.queryByLabelText(/Mã định danh/)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Tên model\s*\*?$/));
    await user.type(screen.getByLabelText(/^Tên model\s*\*?$/), 'Renamed chat');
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
    await screen.findByRole('heading', { name: 'Hạn mức Token Ngày (UTC)' });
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
    await user.click(await screen.findByRole('button', { name: 'Sửa provider' }));
    const draft = screen.getByLabelText(/Tên provider/);
    await user.clear(draft);
    await user.type(draft, 'Unsaved draft');
    await user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối' }));
    expect(await screen.findByRole('status')).toHaveTextContent('AI_CONNECTION_OK');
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
    const modelPanel = await screen.findByRole('region', { name: 'Model của Local Ollama' });
    const check = within(modelPanel).getByRole('button', { name: 'Kiểm tra kết nối' });
    await waitFor(() => expect(check).toBeEnabled());
    await user.click(check);
    expect(await screen.findByRole('status')).toHaveTextContent('AI_CONNECTION_MODEL_NOT_FOUND');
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
      [`PUT ${prefix}/models/new-chat`]: () => ({ status: 200, body: secondModel }),
    });
    const secondLink = await screen.findByRole('link', { name: 'Second provider' });
    expect(secondLink).toHaveAttribute('href', '/admin/ai/providers/second');
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
    expect(screen.queryByText('Second chat')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm model' })).not.toBeInTheDocument();
    await user.click(secondLink);
    await screen.findByRole('heading', { name: 'Second provider' });
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
    expect(screen.getByText('Second chat')).toBeInTheDocument();
    const info = screen.getByRole('region', { name: 'Thông tin provider' });
    expect(within(info).getByText(second.baseUrl)).toBeInTheDocument();
    expect(within(info).getByText('OpenAI Compatible')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Danh sách provider' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm model' }));
    expect(
      within(screen.getByRole('dialog')).queryByRole('combobox', { name: /^Provider/ }),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Mã định danh/), 'new-chat');
    await user.type(screen.getByLabelText(/^Tên model\s*\*?$/), 'New chat');
    await user.type(screen.getByLabelText(/Tên model tại provider/), 'qwen2.5:3b');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(server.callsTo(`PUT ${prefix}/models/new-chat`)).toHaveLength(1));
    expect(server.callsTo(`PUT ${prefix}/models/new-chat`)[0]?.body).toMatchObject({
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
    await user.click(await screen.findByRole('button', { name: 'Xóa model Event Chat' }));
    expect(server.callsTo(`DELETE ${prefix}/models/chat`)).toHaveLength(0);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    await waitFor(() => expect(server.callsTo(`DELETE ${prefix}/models/chat`)).toHaveLength(1));
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([input]) => String(input).includes('/models/chat?providerCode=local')),
    ).toBe(true);
    expect(
      await within(screen.getByRole('dialog')).findByText(/phiên bản gói/),
    ).toBeInTheDocument();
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
    await user.click(await screen.findByRole('button', { name: 'Xóa provider Local Ollama' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(server.callsTo(`DELETE ${prefix}/providers/local`)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Xóa provider Local Ollama' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    await screen.findByText('Chưa có provider');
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
    await user.click(screen.getByRole('link', { name: 'Quay lại danh sách provider' }));
    const next = await screen.findByRole('link', { name: 'Other provider' });
    expect(screen.queryByRole('region', { name: 'Thông tin provider' })).not.toBeInTheDocument();
    await user.click(next);
    await screen.findByText('Other chat');
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
  });

  it('does not fall back to another provider when the requested provider does not exist', async () => {
    start('/admin/ai/providers/missing', {
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
    });
    await screen.findByText('Không tìm thấy provider');
    expect(screen.queryByText('Event Chat')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm model' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa provider' })).not.toBeInTheDocument();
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
    await user.click(await screen.findByRole('button', { name: 'Xóa provider Local Ollama' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));
    await screen.findByText('Chưa có provider');
    expect(screen.getByRole('heading', { name: 'Nhà cung cấp AI' })).toBeInTheDocument();
    expect(server.callsTo(`DELETE ${prefix}/providers/local`)).toHaveLength(1);
  });
});
