import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type { AccessContext } from '@/core/auth';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID } from '@tests/mocks/platformFixtures';

const prefix = '/platform-tenant/api/admin/platform/ai';
afterEach(() => vi.restoreAllMocks());
const provider = {
  id: 'b8c00000-0000-4000-8000-000000000001',
  code: 'local',
  displayName: 'Local Ollama',
  baseUrl: 'http://localhost:11434/v1',
  isEnabled: true,
  createdAt: '2026-10-10T00:00:00Z',
  updatedAt: '2026-10-10T00:00:00Z',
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

describe('Cấu hình nhà cung cấp tự host', () => {
  it('sends only current connection fields when editing', async () => {
    const { user, server } = start('/admin/ai/providers/local', {
      [`PUT ${prefix}/providers/local`]: () => ({ status: 200, body: provider }),
    });
    await user.click(await screen.findByRole('button', { name: 'Sửa nhà cung cấp' }));
    expect(screen.queryByLabelText(/^API key/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(server.callsTo(`PUT ${prefix}/providers/local`)).toHaveLength(1));
    expect(server.callsTo(`PUT ${prefix}/providers/local`)[0]?.body).toEqual({
      displayName: provider.displayName,
      baseUrl: provider.baseUrl,
      isEnabled: true,
    });
  });
});

it('SA edits the complete database policy including question length and shared model load', async () => {
  const configuration = {
    answerStyle: 'STANDARD',
    chatOutputTokens: 384,
    summaryOutputTokens: 768,
    matchingOutputTokens: 512,
    engagementOutputTokens: 512,
    dialogueOutputTokens: 96,
    planningOutputTokens: 256,
    clarificationOutputTokens: 128,
    questionMaxChars: 2000,
    contextMaxChars: 6000,
    historyMaxChars: 3000,
    cacheEnabled: true,
    cacheSeconds: 604800,
    maxFailovers: 1,
    matchingRequestsPerCompanyMinute: 10,
    modelMaxConcurrency: 2,
  };
  const policy = {
    current: { version: 7, configuration, createdAt: '2026-10-23T00:00:00Z' },
    source: 'ADMIN_POLICY',
  };
  const { user, server } = start('/admin/ai/policy', {
    [`GET ${prefix}/usage-policy`]: () => ({ status: 200, body: policy }),
    [`PUT ${prefix}/usage-policy`]: () => ({ status: 200, body: policy }),
  });
  const question = await screen.findByLabelText('Câu hỏi tối đa (ký tự)');
  expect(question).toHaveValue(2000);
  expect(screen.getByLabelText('Yêu cầu chạy cùng lúc vào mô hình')).toHaveValue(2);
  await user.clear(question);
  await user.type(question, '2500');
  await user.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
  await waitFor(() => expect(server.callsTo(`PUT ${prefix}/usage-policy`)).toHaveLength(1));
  expect(server.callsTo(`PUT ${prefix}/usage-policy`)[0]?.body).toMatchObject({
    expectedVersion: 7,
    configuration: { ...configuration, questionMaxChars: 2500 },
  });
});
