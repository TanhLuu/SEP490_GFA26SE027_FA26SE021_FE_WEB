import { StrictMode } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { registerAuthBridge } from '@/core/api/httpClient';
import { PendingApprovalsPanel } from '@/features/platform/components/PendingApprovalsPanel';

const countsPath = '/company-membership/api/admin/verification-cases/counts';
const queuePath = '/platform-tenant/api/admin/tenant-change-requests?status=SUBMITTED';
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  registerAuthBridge({
    getAccessToken: () => 'isolated-client-fixture',
    refreshAccessToken: async () => null,
    onAuthenticationLost: vi.fn(),
  });
  fetchMock = vi.fn(async (path: string) =>
    json(path === countsPath ? { submitted: 0, underReview: 0 } : []),
  );
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  registerAuthBridge(null);
  vi.unstubAllGlobals();
});
function mount() {
  return render(
    <StrictMode>
      <MemoryRouter>
        <PendingApprovalsPanel />
      </MemoryRouter>
    </StrictMode>,
  );
}

test('WEB-ADMIN-002 loading remains visible until both reads confirm there is no work', async () => {
  const pending: Array<(value: Response) => void> = [];
  fetchMock.mockImplementation(() => new Promise<Response>((resolve) => pending.push(resolve)));
  mount();
  expect(screen.getByRole('status', { name: 'Đang tải hồ sơ cần xử lý…' })).toBeVisible();
  await waitFor(() => expect(pending).toHaveLength(2));
  await act(async () => pending[0]?.(json({ submitted: 0, underReview: 0 })));
  expect(screen.getByRole('status')).toBeVisible();
  await act(async () => pending[1]?.(json([])));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Cần xử lý' })).toBeNull());
  expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([countsPath, queuePath]);
});

test('WEB-ADMIN-003 failure in both reads shows two retryable alerts', async () => {
  fetchMock.mockImplementation(async () => json({}, 503));
  mount();
  await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
  expect(screen.getByRole('region', { name: 'Cần xử lý' })).toBeVisible();
  expect(screen.getAllByRole('button', { name: 'Thử lại' })).toHaveLength(2);
  expect(screen.queryByRole('link', { name: 'Duyệt ngay' })).toBeNull();
});

test('WEB-ADMIN-004 retry reloads only the failed company read and recovers its count', async () => {
  let failed = true;
  fetchMock.mockImplementation(async (path: string) =>
    path === countsPath
      ? failed
        ? json({}, 503)
        : json({ submitted: 1, underReview: 1 })
      : json([]),
  );
  mount();
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Chưa tải được hồ sơ doanh nghiệp');
  failed = false;
  await userEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
  const link = await screen.findByRole('link', { name: 'Duyệt ngay' });
  expect(link).toHaveAttribute('href', '/admin/companies?tab=verification');
  expect(screen.getByText('2', { selector: '.sa-attention-value' })).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(fetchMock.mock.calls.filter((call) => call[0] === countsPath)).toHaveLength(2);
  expect(fetchMock.mock.calls.filter((call) => call[0] === queuePath)).toHaveLength(1);
});

test('WEB-ADMIN-005 a failed association read preserves successful company work', async () => {
  fetchMock.mockImplementation(async (path: string) =>
    path === countsPath ? json({ submitted: 3, underReview: 0 }) : json({}, 503),
  );
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được yêu cầu của hiệp hội');
  expect(screen.getByText('3', { selector: '.sa-attention-value' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Duyệt ngay' })).toHaveAttribute(
    'href',
    '/admin/companies?tab=verification',
  );
});

test('WEB-ADMIN-006 forbidden reads remain visible as permission errors', async () => {
  fetchMock.mockImplementation(async (path: string) =>
    path === countsPath ? json({}, 403) : json([]),
  );
  mount();
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Chưa tải được hồ sơ doanh nghiệp');
  expect(alert.textContent).toMatch(/quyền/);
  expect(screen.queryByRole('link', { name: 'Duyệt ngay' })).toBeNull();
});
