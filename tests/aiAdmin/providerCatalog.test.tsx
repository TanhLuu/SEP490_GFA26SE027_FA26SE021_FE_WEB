import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AiProviderCatalog } from '@/features/aiAdmin/components/AiProviderPanels';
import type { AiModel, AiProvider } from '@/features/aiAdmin/model/contracts';

vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: { testConnection: vi.fn() } }));

const provider: AiProvider = {
  id: 'p1',
  code: 'ollama-local',
  displayName: 'Ollama nội bộ',
  baseUrl: 'http://127.0.0.1:11434/v1',
  isEnabled: true,
  maxConcurrency: 2,
  createdAt: '',
  updatedAt: '',
};
const model = (code: string, kind: AiModel['modelKind']): AiModel => ({
  id: code,
  providerId: provider.id,
  code,
  displayName: code,
  providerModelName: `${code}:latest`,
  modelKind: kind,
  contextWindow: kind === 'CHAT' ? 8192 : null,
  maxOutputTokens: null,
  isEnabled: true,
  createdAt: '',
  updatedAt: '',
});

test('each provider lists its models on the same page, without a detail page', () => {
  const onAddModel = vi.fn();
  const onEditModel = vi.fn();
  render(
    <MemoryRouter>
      <AiProviderCatalog
        providers={[provider]}
        models={[model('qwen', 'CHAT'), model('nomic', 'EMBEDDING')]}
        writable
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onAddModel={onAddModel}
        onEditModel={onEditModel}
        onDeleteModel={vi.fn()}
      />
    </MemoryRouter>,
  );

  const section = within(screen.getByRole('region', { name: 'Nhà cung cấp Ollama nội bộ' }));
  expect(section.getByText(/2 yêu cầu chạy cùng lúc/)).toBeInTheDocument();
  expect(section.getByText('Trả lời (Chat)')).toBeInTheDocument();
  expect(section.getByText('Tìm kiếm (Embedding)')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();

  fireEvent.click(section.getByRole('button', { name: 'Thêm mô hình' }));
  expect(onAddModel).toHaveBeenCalledWith(provider);
  fireEvent.click(section.getByRole('button', { name: 'Sửa mô hình qwen' }));
  expect(onEditModel).toHaveBeenCalledWith(provider, expect.objectContaining({ code: 'qwen' }));
});

test('the model serving the shared pair is marked and cannot be deleted from the list', () => {
  render(
    <MemoryRouter>
      <AiProviderCatalog
        providers={[provider]}
        models={[model('qwen', 'CHAT'), model('old-chat', 'CHAT')]}
        runtime={{
          configured: true,
          configurationSource: 'ADMIN_CONFIGURATION',
          version: 'v',
          code: 'AI_RUNTIME_CONFIGURED',
          chat: { providerCode: provider.code, modelCode: 'qwen', displayName: 'qwen' },
          embedding: null,
        }}
        writable
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onAddModel={vi.fn()}
        onEditModel={vi.fn()}
        onDeleteModel={vi.fn()}
      />
    </MemoryRouter>,
  );

  expect(screen.getAllByText('Đang dùng chung')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /qwen đang được dùng chung/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Xóa mô hình old-chat' })).toBeEnabled();
  // Connection is checked for the server and the shared pair, not on every model row.
  expect(screen.getAllByRole('button', { name: 'Kiểm tra kết nối' })).toHaveLength(1);
});
