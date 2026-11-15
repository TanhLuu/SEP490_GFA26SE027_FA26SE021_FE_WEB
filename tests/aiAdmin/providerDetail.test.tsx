import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AiProviderDetail } from '@/features/aiAdmin/components/AiProviderPanels';
import type { AiModel, AiProvider } from '@/features/aiAdmin/model/contracts';
import { DetailHeader, StatusBadge } from '@/shared/ui';

vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: { testConnection: vi.fn() } }));

const provider = {
  id: 'p1',
  code: 'demo-ollama-local',
  displayName: 'Ollama local',
  baseUrl: 'http://localhost:11434/v1',
  isEnabled: true,
  createdAt: '2026-09-18T00:48:00Z',
  updatedAt: '2026-11-04T05:14:00Z',
} as unknown as AiProvider;

const model = {
  id: 'm1',
  providerId: 'p1',
  code: 'demo-chat',
  displayName: 'qwen2.5:3b',
  providerModelName: 'qwen2.5:3b',
  modelKind: 'CHAT',
  contextWindow: 8192,
  maxOutputTokens: 1024,
  isEnabled: true,
} as unknown as AiModel;

describe('AI provider detail', () => {
  it('puts Back, the status and the record actions in one header', () => {
    render(
      <MemoryRouter>
        <DetailHeader
          back={{ to: '/admin/ai/providers', label: 'Quay lại danh sách nhà cung cấp' }}
          title="Ollama local"
          status={<StatusBadge label="Đang bật" tone="success" />}
          meta={<span>demo-ollama-local</span>}
          actions={<button type="button">Sửa nhà cung cấp</button>}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Quay lại danh sách nhà cung cấp' })).toHaveAttribute(
      'href',
      '/admin/ai/providers',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Ollama local' })).toBeInTheDocument();
    expect(screen.getByText('Đang bật')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sửa nhà cung cấp' })).toBeInTheDocument();
  });

  it('shows the connection facts and a labelled actions column, without its own provider buttons', () => {
    render(
      <MemoryRouter>
        <AiProviderDetail
          provider={provider}
          models={[model]}
          writable
          onAddModel={vi.fn()}
          onEditModel={vi.fn()}
          onDeleteModel={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Thông tin kết nối' })).toBeInTheDocument();
    expect(screen.getByText('http://localhost:11434/v1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mô hình (1)' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Thao tác' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xóa nhà cung cấp/ })).not.toBeInTheDocument();
  });
});
