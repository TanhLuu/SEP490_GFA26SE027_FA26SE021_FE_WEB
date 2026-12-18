import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { TenantChangeRequestsPage } from '@/features/platformAdmin/pages/TenantChangeRequestsPage';

const queue = vi.hoisted(() => vi.fn());

vi.mock('@/features/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/platform')>()),
  tenantChangeApi: { queue },
}));

function view(tenantId: string, name: string, status: string, submittedAt: string | null) {
  return {
    request: {
      requestId: `r-${tenantId}`,
      tenantId,
      status,
      reason: 'Đổi số điện thoại',
      proposedLegalName: null,
      proposedTaxId: null,
      proposedDisplayName: null,
      proposedShortName: null,
      proposedContactEmail: null,
      proposedContactPhone: '0281234567',
      proposedAddressText: null,
      submittedAt,
      updatedAt: '2026-12-01T00:00:00Z',
      version: 2,
    },
    current: { displayName: name },
    attachments: [],
    tenantName: name,
  };
}

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function mount() {
  render(
    <MemoryRouter initialEntries={['/admin/association-change-requests']}>
      <Routes>
        <Route path="/admin/association-change-requests" element={<TenantChangeRequestsPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => queue.mockReset());

test('lists submitted requests and opens the association on its change tab', async () => {
  queue.mockResolvedValue([view('t-1', 'Hiệp hội Gò Vấp', 'SUBMITTED', '2026-11-16T01:13:00Z')]);
  mount();

  fireEvent.click(await screen.findByRole('link', { name: 'Hiệp hội Gò Vấp' }));

  expect(queue).toHaveBeenCalledWith(null, 'SUBMITTED', expect.anything());
  expect(screen.getByTestId('where')).toHaveTextContent('/admin/tenants/t-1?tab=changes');
});

test('"Cần bổ sung" shows requests sent back, never an unsent draft', async () => {
  queue.mockResolvedValue([]);
  mount();
  await screen.findByText('Không có yêu cầu nào đang chờ duyệt.');
  queue.mockResolvedValue([
    view('t-2', 'Hiệp hội Sent Back', 'AWAITING_TENANT', '2026-11-20T00:00:00Z'),
    view('t-3', 'Hiệp hội Draft', 'AWAITING_TENANT', null),
  ]);

  fireEvent.click(screen.getByRole('button', { name: 'Cần bổ sung' }));

  expect(await screen.findByText('Hiệp hội Sent Back')).toBeInTheDocument();
  expect(screen.queryByText('Hiệp hội Draft')).toBeNull();
  expect(queue).toHaveBeenLastCalledWith(null, 'AWAITING_TENANT', expect.anything());
});
