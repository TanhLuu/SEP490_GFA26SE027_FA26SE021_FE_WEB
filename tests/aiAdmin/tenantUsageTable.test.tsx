import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AiStatisticsContent } from '@/features/aiAdmin/components/AiStatisticsContent';

const api = vi.hoisted(() => ({ statistics: vi.fn(), tenantUsage: vi.fn() }));
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: api }));

const row = (overrides: Record<string, unknown> = {}) => ({
  tenantId: 't-1',
  tenantCode: 'HHYD',
  legalName: 'Hiệp hội Y Dược',
  status: 'ACTIVE',
  chatQuestionsUsed: 1250,
  analysesUsed: 4,
  analysesLimit: 20,
  succeeded: 90,
  failed: 10,
  ...overrides,
});

beforeEach(() => {
  api.statistics.mockResolvedValue({ models: [] });
});

function renderTable(items: unknown[]) {
  api.tenantUsage.mockResolvedValue({
    items,
    page: 1,
    pageSize: 20,
    totalCount: items.length,
    totalPages: 1,
    periodStart: '2026-10-31T17:00:00Z',
    periodEnd: '2026-11-30T17:00:00Z',
  });
  render(
    <MemoryRouter>
      <AiStatisticsContent />
    </MemoryRouter>,
  );
}

test("each association shows this month's AI use on its row, without opening a detail page", async () => {
  renderTable([row()]);

  const cells = within(await screen.findByRole('row', { name: /Hiệp hội Y Dược/ }));
  expect(cells.getByText('1.250')).toBeInTheDocument();
  expect(cells.getByText('/ 20', { exact: false })).toBeInTheDocument();
  expect(cells.getByText('100')).toBeInTheDocument();
  expect(cells.getByText('10 (10.0%)')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.getByText(/Tháng 11\/2026/)).toBeInTheDocument();
});

test('unknown questions and an unconfigured analysis limit are shown as such', async () => {
  renderTable([row({ chatQuestionsUsed: null, analysesLimit: null, failed: 0 })]);

  const cells = within(await screen.findByRole('row', { name: /Hiệp hội Y Dược/ }));
  expect(cells.getByText('—')).toBeInTheDocument();
  expect(cells.getByText('chưa cấu hình', { exact: false })).toBeInTheDocument();
});
