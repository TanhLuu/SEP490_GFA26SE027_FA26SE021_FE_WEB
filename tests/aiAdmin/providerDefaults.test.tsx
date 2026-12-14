import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ProviderModal } from '@/features/aiAdmin/components/AiCatalogDialogs';
const api = vi.hoisted(() => ({ runtime: vi.fn() }));
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: api }));
beforeEach(() => vi.clearAllMocks());

it('defaults to Ollama and the backend address while allowing another provider', async () => {
  api.runtime.mockResolvedValue({ defaultProviderBaseUrl: 'http://ollama:11434/v1' });
  const save = vi.fn().mockResolvedValue(undefined);
  render(<ProviderModal editing={null} busy={false} onClose={vi.fn()} onSave={save} />);
  expect(screen.getByLabelText(/Tên nhà cung cấp/)).toHaveValue('Ollama');
  await waitFor(() =>
    expect(screen.getByLabelText(/Địa chỉ API/)).toHaveValue('http://ollama:11434/v1'),
  );
  expect(screen.getByLabelText(/Số yêu cầu máy chủ chạy cùng lúc/)).not.toBeVisible();
  fireEvent.change(screen.getByLabelText(/Tên nhà cung cấp/), { target: { value: 'vLLM' } });
  fireEvent.change(screen.getByLabelText(/Địa chỉ API/), {
    target: { value: 'https://model.example/v1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nhà cung cấp' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(expect.any(String), {
      displayName: 'vLLM',
      baseUrl: 'https://model.example/v1',
      isEnabled: true,
      maxConcurrency: 1,
    }),
  );
});
