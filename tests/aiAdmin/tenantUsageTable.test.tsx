import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AiStatisticsContent } from '@/features/aiAdmin/components/AiStatisticsContent';

const api = vi.hoisted(() => ({ tenantUsage: vi.fn() }));
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({ aiApi: api }));

const row = (overrides: Record<string, unknown> = {}) => ({
  tenantId: 't-1',
  tenantCode: 'HHYD',
  legalName: 'Hiệp hội Y Dược',
  status: 'ACTIVE',
  chatQuestionsUsed: 1250,
  analysesUsed: 4,
  analysesLimit: 20,
  ...overrides,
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
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.getByText(/Tháng 11\/2026/)).toBeInTheDocument();
});

test('only business usage is shown: no technical request counts, error rates, model tab or tenant code', async () => {
  renderTable([row()]);

  await screen.findByRole('row', { name: /Hiệp hội Y Dược/ });
  expect(screen.queryByText('Yêu cầu AI')).not.toBeInTheDocument();
  expect(screen.queryByText('Tỷ lệ thành công')).not.toBeInTheDocument();
  expect(screen.queryByText('Sử dụng theo mô hình')).not.toBeInTheDocument();
  expect(screen.queryByText('HHYD')).not.toBeInTheDocument();
});

test('unknown questions and an unconfigured analysis limit are shown as such', async () => {
  renderTable([row({ chatQuestionsUsed: null, analysesLimit: null })]);

  const cells = within(await screen.findByRole('row', { name: /Hiệp hội Y Dược/ }));
  expect(cells.getByText('—')).toBeInTheDocument();
  expect(cells.getByText('chưa cấu hình', { exact: false })).toBeInTheDocument();
});
