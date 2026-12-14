import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AiProviderWorkspace } from '@/features/aiAdmin/pages/AiMetadataPages';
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
  ['providers', 'Runtime panel'],
  ['statistics', 'Statistics panel'],
  ['engagement-models', 'Engagement panel'],
])('the %s page loads its independent panel', async (path, panel) => {
  render(
    <MemoryRouter initialEntries={[`/admin/ai/${path}`]}>
      <AiProviderWorkspace />
    </MemoryRouter>,
  );
  expect(await screen.findByText(panel)).toBeInTheDocument();
  expect(screen.queryByText(/Nâng cao: cách trả lời/)).not.toBeInTheDocument();
  if (path === 'statistics' || path === 'engagement-models') {
    expect(api.providers).not.toHaveBeenCalled();
    expect(api.models).not.toHaveBeenCalled();
  }
});
