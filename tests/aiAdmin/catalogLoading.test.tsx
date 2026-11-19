import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AiProviderWorkspace } from '@/features/aiAdmin/pages/AiMetadataPages';

const catalog = vi.hoisted(() => ({ providers: vi.fn(), models: vi.fn() }));
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: catalog }));
vi.mock('@/features/aiAdmin/components/UsagePolicyPanel', () => ({
  UsagePolicyPanel: () => <p>Policy panel</p>,
}));
vi.mock('@/features/aiAdmin/components/AiStatisticsContent', () => ({
  AiStatisticsContent: () => <p>Statistics panel</p>,
}));
vi.mock('@/features/aiAdmin/components/EngagementModelsPanel', () => ({
  EngagementModelsPanel: () => <p>Engagement panel</p>,
}));
vi.mock('@/features/aiAdmin/components/AiProviderPanels', () => ({
  AiProvidersTable: () => <p>Providers loaded</p>,
  AiProviderDetail: () => <p>Provider detail loaded</p>,
}));

test.each([
  ['policy', 'Policy panel'],
  ['statistics', 'Statistics panel'],
  ['engagement-models', 'Engagement panel'],
])(
  'the %s page loads independently without the unused provider/model catalog',
  async (path, panel) => {
    render(
      <MemoryRouter initialEntries={[`/admin/ai/${path}`]}>
        <AiProviderWorkspace />
      </MemoryRouter>,
    );
    expect(await screen.findByText(panel)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Đang tải…')).not.toBeInTheDocument());
    expect(catalog.providers).not.toHaveBeenCalled();
    expect(catalog.models).not.toHaveBeenCalled();
  },
);

test.each([undefined, 'example'])(
  'provider list/detail still loads both catalog resources (%s)',
  async (providerCode) => {
    catalog.providers.mockResolvedValue([]);
    catalog.models.mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={['/admin/ai/providers']}>
        <AiProviderWorkspace providerCode={providerCode} />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText(providerCode ? 'Provider detail loaded' : 'Providers loaded'),
    ).toBeInTheDocument();
    expect(catalog.providers).toHaveBeenCalledTimes(1);
    expect(catalog.models).toHaveBeenCalledTimes(1);
  },
);
