import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
  const server = installIamServer({ ...signedInHandlers(), ...handlers });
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
    const { user, server } = start('/admin/ai/models', {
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
  it('creates a missing tenant configuration, maps provider/model correctly and displays unchanged usage after a budget edit', async () => {
    let configuration: Record<string, unknown> | null = null;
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
    const route = `${prefix}/tenants/${TENANT_ID}/configuration`;
    const { user, server } = start(`/admin/ai/tenants/${TENANT_ID}`, {
      [`GET ${prefix}/providers`]: () => ({ status: 200, body: [provider] }),
      [`GET ${prefix}/models`]: () => ({ status: 200, body: [model] }),
      [`GET ${route}`]: () =>
        configuration
          ? { status: 200, body: configuration }
          : { status: 404, body: { code: 'AI_ADMIN_TENANT_CONFIGURATION_NOT_FOUND' } },
      [`PUT ${route}`]: (request) => {
        configuration = {
          ...(request.body as object),
          tenantId: TENANT_ID,
          createdAt: provider.createdAt,
          updatedAt: new Date().toISOString(),
        };
        return { status: 200, body: configuration };
      },
      [`GET ${prefix}/tenants/${TENANT_ID}/token-usage`]: () => ({
        status: 200,
        body: {
          tenantId: TENANT_ID,
          daily: period,
          monthly: { ...period, budget: null, remainingTokens: null, unlimited: true },
        },
      }),
    });
    await screen.findByText('Chưa cấu hình AI');
    await user.selectOptions(
      screen.getByLabelText(/Provider \/ Model mặc định/),
      `${provider.id}/chat`,
    );
    await user.type(screen.getByLabelText(/Ngân sách token mỗi ngày/), '10000');
    await user.selectOptions(screen.getByLabelText(/Trạng thái vận hành/), 'true');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await screen.findByText('Token ngày hiện tại (UTC)');
    expect(server.callsTo(`PUT ${route}`)[0]?.body).toEqual({
      defaultProviderCode: 'local',
      defaultModelCode: 'chat',
      isEnabled: true,
      maxOutputTokens: null,
      dailyTotalTokenBudget: 10000,
      monthlyTotalTokenBudget: null,
    });
    expect(screen.getAllByText('23')).toHaveLength(2);
    expect(screen.getAllByText('7')).toHaveLength(2);
    expect(screen.getByText('9970')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Ngân sách token mỗi ngày/));
    await user.type(screen.getByLabelText(/Ngân sách token mỗi ngày/), '12000');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() =>
      expect(server.callsTo(`GET ${prefix}/tenants/${TENANT_ID}/token-usage`)).toHaveLength(2),
    );
    expect(screen.getAllByText('23')).toHaveLength(2);
    expect(server.requests.every((r) => !r.path.includes('/reset'))).toBe(true);
  });
  it('blocks Association Admin from AI administration before any bridge request', async () => {
    const { server } = start('/admin/ai/providers', {}, 'ASSOCIATION_ADMIN');
    await screen.findByText('Bạn không có quyền truy cập trang này.');
    expect(screen.queryByRole('heading', { name: 'Provider AI' })).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${prefix}/providers`)).toHaveLength(0);
  });
});
