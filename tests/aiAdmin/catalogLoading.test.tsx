import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AiEngagementModelsPage, AiProvidersPage, AiStatisticsPage } from '@/features/aiAdmin';
const api = vi.hoisted(() => ({
  providers: vi.fn().mockResolvedValue([]),
  models: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: api }));
beforeEach(() => vi.clearAllMocks());
vi.mock('@/features/aiAdmin/components/AiRuntimePanel', () => ({
  AiRuntimePanel: () => <p>Runtime panel</p>,
}));
vi.mock('@/features/aiAdmin/components/AiStatisticsContent', () => ({
  AiStatisticsContent: () => <p>Statistics panel</p>,
}));
vi.mock('@/features/aiAdmin/components/EngagementModelsPanel', () => ({
  EngagementModelsPanel: () => <p>Engagement panel</p>,
}));
test.each([
  ['Cấu hình AI', AiProvidersPage, 'Runtime panel'],
  ['Thống kê sử dụng', AiStatisticsPage, 'Statistics panel'],
  ['Phân loại hội viên', AiEngagementModelsPage, 'Engagement panel'],
])('the %s page loads its independent panel', async (title, Page, panel) => {
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
  expect(await screen.findByText(panel)).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  if (Page !== AiProvidersPage) {
    expect(api.providers).not.toHaveBeenCalled();
    expect(api.models).not.toHaveBeenCalled();
  }
});
