import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
import type { AiModel, AiProvider } from '@/features/aiAdmin/model/contracts';
import { AiRuntimePanel } from '@/features/aiAdmin/components/AiRuntimePanel';

const api = vi.hoisted(() => ({
  runtime: vi.fn(),
  testConnection: vi.fn(),
  updateRuntime: vi.fn(),
}));
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: api }));
beforeEach(() => vi.clearAllMocks());

it('shows runtime models and checks their connection with two focused model selectors', async () => {
  api.runtime.mockResolvedValue({
    configured: true,
    configurationSource: 'DEPLOYMENT',
    chat: { providerCode: 'local', modelCode: 'chat', displayName: 'Qwen' },
    embedding: { providerCode: 'local', modelCode: 'embed', displayName: 'Nomic' },
  });
  api.testConnection.mockResolvedValue({
    success: true,
    code: 'AI_CONNECTION_OK',
    providerCode: 'local',
    modelCode: 'chat',
    modelAvailable: true,
    checkedAt: '2026-12-12T00:00:00Z',
  });
  render(<AiRuntimePanel />);

  expect(await screen.findByText(/Đang dùng: Qwen./)).toBeInTheDocument();
  expect(screen.getByText(/Đang dùng: Nomic./)).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Lưu|Thêm|Sửa|Xóa/ })).not.toBeInTheDocument();
  const buttons = screen.getAllByRole('button', { name: 'Kiểm tra kết nối' });
  expect(buttons).toHaveLength(2);
  const chatButton = buttons[0];
  if (!chatButton) throw new Error('Missing chat connection check');
  fireEvent.click(chatButton);
  await waitFor(() =>
    expect(api.testConnection).toHaveBeenCalledWith(
      'models',
      'chat',
      'local',
      expect.any(AbortSignal),
    ),
  );
});

it('does not report an unconfigured server as ready', async () => {
  api.runtime.mockResolvedValue({
    configured: false,
    configurationSource: 'DEPLOYMENT',
    chat: null,
    embedding: null,
  });
  render(<AiRuntimePanel />);

  expect(await screen.findByText('Cần chọn mô hình')).toBeInTheDocument();
  expect(screen.queryByText('Đã cấu hình')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Kiểm tra kết nối' })).not.toBeInTheDocument();
});

const provider: AiProvider = {
  id: 'p1',
  code: 'local',
  displayName: 'Ollama',
  baseUrl: 'http://localhost:11434/v1',
  isEnabled: true,
  maxConcurrency: 1,
  createdAt: '',
  updatedAt: '',
};
const models: AiModel[] = ['chat', 'chat-v2', 'embed', 'embed-v2'].map((code) => ({
  id: code,
  code,
  providerId: provider.id,
  displayName: code,
  providerModelName: code,
  modelKind: code.startsWith('embed') ? 'EMBEDDING' : 'CHAT',
  contextWindow: 8192,
  maxOutputTokens: null,
  isEnabled: true,
  createdAt: '',
  updatedAt: '',
}));
const current = {
  configured: true,
  configurationSource: 'ADMIN_CONFIGURATION',
  version: 'a'.repeat(64),
  chat: { providerCode: 'local', modelCode: 'chat', displayName: 'Current chat' },
  embedding: { providerCode: 'local', modelCode: 'embed', displayName: 'Current embedding' },
};

it('SA switches chat with the current version and without changing the embedding', async () => {
  api.runtime.mockResolvedValue(current);
  api.updateRuntime.mockResolvedValue(current);
  render(<AiRuntimePanel providers={[provider]} models={models} />);
  await waitFor(() => expect(screen.getByLabelText('Model trả lời (Chat)')).toHaveValue('chat'));
  fireEvent.change(screen.getByLabelText('Model trả lời (Chat)'), { target: { value: 'chat-v2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sử dụng mô hình đã chọn' }));
  await waitFor(() =>
    expect(api.updateRuntime).toHaveBeenCalledWith(
      {
        chat: { providerCode: 'local', modelCode: 'chat-v2' },
        embedding: { providerCode: 'local', modelCode: 'embed' },
        expectedVersion: current.version,
        embeddingReindexConfirmed: false,
      },
      expect.objectContaining({ replayOnUnauthorized: false }),
    ),
  );
});

it('requires explicit confirmation before changing embedding', async () => {
  api.runtime.mockResolvedValue(current);
  api.updateRuntime.mockResolvedValue(current);
  render(<AiRuntimePanel providers={[provider]} models={models} />);
  await waitFor(() =>
    expect(screen.getByLabelText('Model tìm kiếm (Embedding)')).toHaveValue('embed'),
  );
  fireEvent.change(screen.getByLabelText('Model tìm kiếm (Embedding)'), {
    target: { value: 'embed-v2' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sử dụng mô hình đã chọn' }));
  expect(api.updateRuntime).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đổi embedding' }));
  await waitFor(() =>
    expect(api.updateRuntime).toHaveBeenCalledWith(
      expect.objectContaining({
        embedding: { providerCode: 'local', modelCode: 'embed-v2' },
        embeddingReindexConfirmed: true,
      }),
      expect.anything(),
    ),
  );
});

it('blocks stale writes after 409 and never retries the change automatically', async () => {
  api.runtime.mockResolvedValue(current);
  api.updateRuntime.mockRejectedValue(
    new AppError({ category: 'conflict', status: 409, code: 'AI_ADMIN_CONFIGURATION_CONFLICT' }),
  );
  render(<AiRuntimePanel providers={[provider]} models={models} />);
  await waitFor(() => expect(screen.getByLabelText('Model trả lời (Chat)')).toHaveValue('chat'));
  fireEvent.change(screen.getByLabelText('Model trả lời (Chat)'), { target: { value: 'chat-v2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sử dụng mô hình đã chọn' }));
  expect(await screen.findByText(/Cấu hình bị trùng hoặc vừa thay đổi/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sử dụng mô hình đã chọn' })).toBeDisabled();
  expect(api.updateRuntime).toHaveBeenCalledTimes(1);
});

it('keeps the current pair selected when the catalog arrives after runtime metadata', async () => {
  api.runtime.mockResolvedValue(current);
  const view = render(<AiRuntimePanel />);
  await screen.findByText(/Đang dùng: Current chat/);
  view.rerender(<AiRuntimePanel providers={[provider]} models={models} />);
  expect(screen.getByLabelText('Model trả lời (Chat)')).toHaveValue('chat');
  expect(screen.getByLabelText('Model tìm kiếm (Embedding)')).toHaveValue('embed');
  // The list now names the model in use, so the fallback line disappears.
  expect(screen.queryByText(/Đang dùng: Current chat/)).not.toBeInTheDocument();
  // Nothing changed yet: no save action and no re-indexing warning.
  expect(screen.queryByRole('button', { name: 'Sử dụng mô hình đã chọn' })).not.toBeInTheDocument();
  expect(screen.queryByText(/lập lại chỉ mục/)).not.toBeInTheDocument();
});

it('warns about re-indexing only for an embedding change and can undo the selection', async () => {
  api.runtime.mockResolvedValue(current);
  render(<AiRuntimePanel providers={[provider]} models={models} />);
  await waitFor(() => expect(screen.getByLabelText('Model trả lời (Chat)')).toHaveValue('chat'));
  fireEvent.change(screen.getByLabelText('Model trả lời (Chat)'), { target: { value: 'chat-v2' } });
  expect(screen.queryByText(/lập lại chỉ mục/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Model tìm kiếm (Embedding)'), {
    target: { value: 'embed-v2' },
  });
  expect(screen.getByText(/lập lại chỉ mục tài liệu/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Hủy thay đổi' }));
  expect(screen.getByLabelText('Model trả lời (Chat)')).toHaveValue('chat');
  expect(screen.getByLabelText('Model tìm kiếm (Embedding)')).toHaveValue('embed');
  expect(screen.queryByRole('button', { name: 'Sử dụng mô hình đã chọn' })).not.toBeInTheDocument();
  expect(api.updateRuntime).not.toHaveBeenCalled();
});
