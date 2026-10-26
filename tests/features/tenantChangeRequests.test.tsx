import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { TenantChangeRequestsTab } from '@/features/platform/components/TenantChangeReview';
import { TenantVerifiedInfoPanel } from '@/features/tenant/components/TenantChangeRequestsPanel';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));
vi.mock('@/features/tenant/model/useTenantPermission', () => ({ useTenantPermission: () => true }));

const profile = {
  displayName: 'Hiệp hội Cũ',
  shortName: null,
  description: null,
  contactEmail: 'cu@example.test',
  contactPhone: '0901234567',
  addressText: null,
  updatedAt: '2027-11-01T08:00:00Z',
  subdomain: null,
  legalName: 'Hiệp hội Doanh nghiệp Cũ',
};
const current = { ...profile, status: 'ACTIVE' };
const request = (overrides: Record<string, unknown> = {}) => ({
  request: {
    requestId: 'req-1',
    tenantId: 'tenant',
    status: 'AWAITING_TENANT',
    reason: 'Đổi tên theo quyết định mới',
    proposedLegalName: 'Hiệp hội Doanh nghiệp Mới',
    proposedDisplayName: null,
    proposedShortName: null,
    proposedContactEmail: null,
    proposedContactPhone: null,
    proposedAddressText: null,
    submittedAt: null,
    decidedAt: null,
    decisionReason: null,
    createdAt: '2027-11-01T08:00:00Z',
    updatedAt: '2027-11-01T08:00:00Z',
    version: 3,
    ...overrides,
  },
  current,
  attachments: [],
});

const respond = (routes: Record<string, unknown>) =>
  mock.request.mockImplementation((path: string, options: { method?: string } = {}) => {
    const key = `${options.method ?? 'GET'} ${path}`;
    const value = routes[key];
    if (value instanceof Error) return Promise.reject(value);
    return Promise.resolve(value ?? []);
  });

beforeEach(() => mock.request.mockReset());

it('shows verified values read-only, attaches evidence in the form and sends in one step', async () => {
  respond({
    'POST /platform-tenant/api/tenants/tenant/change-requests': request(),
    'POST /platform-tenant/api/tenants/tenant/change-requests/req-1/attachments': {},
    'GET /platform-tenant/api/tenants/tenant/change-requests/req-1': request({ version: 4 }),
    'POST /platform-tenant/api/tenants/tenant/change-requests/req-1/submit': request({
      status: 'SUBMITTED',
      version: 5,
    }),
  });
  render(<TenantVerifiedInfoPanel tenantId="tenant" profile={profile} />);
  expect(await screen.findByText('Hiệp hội Doanh nghiệp Cũ')).toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: /Tên pháp lý/ })).not.toBeInTheDocument();

  fireEvent.click(await screen.findByRole('button', { name: 'Đề nghị thay đổi thông tin' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Tên pháp lý mới/), {
    target: { value: 'Hiệp hội Doanh nghiệp Mới' },
  });
  fireEvent.change(within(dialog).getByLabelText(/Lý do thay đổi/), { target: { value: 'ngắn' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));
  expect(await within(dialog).findByText(/ít nhất 10 ký tự/)).toBeInTheDocument();
  expect(mock.request.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);

  fireEvent.change(within(dialog).getByLabelText(/Lý do thay đổi/), {
    target: { value: 'Đổi tên theo quyết định mới' },
  });
  // A legal name change needs evidence before it is sent.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));
  expect(await within(dialog).findByText(/cần đính kèm quyết định/)).toBeInTheDocument();
  fireEvent.change(dialog.querySelector('input[type="file"]') as HTMLInputElement, {
    target: { files: [new File(['%PDF-1.4'], 'quyet-dinh.pdf', { type: 'application/pdf' })] },
  });
  expect(within(dialog).getByText('quyet-dinh.pdf')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));
  await waitFor(() =>
    expect(mock.request).toHaveBeenCalledWith(
      '/platform-tenant/api/tenants/tenant/change-requests/req-1/submit',
      expect.objectContaining({ body: { version: 4 } }),
    ),
  );
  await waitFor(() =>
    expect(mock.request).toHaveBeenCalledWith(
      '/platform-tenant/api/tenants/tenant/change-requests',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({
          reason: 'Đổi tên theo quyết định mới',
          legalName: 'Hiệp hội Doanh nghiệp Mới',
          contactEmail: null,
        }),
      }),
    ),
  );
});

it('shows what the platform asked for and explains a refused submission in Vietnamese', async () => {
  respond({
    'GET /platform-tenant/api/tenants/tenant/change-requests': [
      request({ decisionReason: 'Vui lòng bổ sung quyết định đổi tên có dấu.' }),
    ],
    'POST /platform-tenant/api/tenants/tenant/change-requests/req-1/submit': new AppError({
      category: 'conflict',
      status: 409,
      code: 'LEGAL_CHANGE_DOCUMENT_REQUIRED',
    }),
  });
  render(<TenantVerifiedInfoPanel tenantId="tenant" profile={profile} />);
  expect(
    await screen.findByText('Vui lòng bổ sung quyết định đổi tên có dấu.'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt' }));
  expect(await screen.findByText(/cần đính kèm quyết định/)).toBeInTheDocument();
  expect(mock.request).toHaveBeenCalledWith(
    '/platform-tenant/api/tenants/tenant/change-requests/req-1/submit',
    expect.objectContaining({ body: { version: 3 } }),
  );
});

it('lets Super Admin reject only with a reason and refreshes the page after an approval', async () => {
  const submitted = request({ status: 'SUBMITTED', submittedAt: '2027-11-02T08:00:00Z' });
  respond({
    'GET /platform-tenant/api/admin/tenant-change-requests': [submitted],
    'POST /platform-tenant/api/admin/tenant-change-requests/req-1/reject': submitted,
    'POST /platform-tenant/api/admin/tenant-change-requests/req-1/approve': submitted,
  });
  const onApplied = vi.fn();
  render(
    <MemoryRouter>
      <TenantChangeRequestsTab tenantId="tenant" onApplied={onApplied} />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Hiệp hội Doanh nghiệp Mới')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
  let dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Từ chối' }));
  expect(await within(dialog).findByText(/ít nhất 5 ký tự để hiệp hội/)).toBeInTheDocument();
  // The service needs at least 5 characters; a shorter reason is caught before it is sent.
  fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: 'sai' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Từ chối' }));
  expect(await within(dialog).findByText(/ít nhất 5 ký tự để hiệp hội/)).toBeInTheDocument();
  expect(mock.request.mock.calls.some(([path]) => String(path).endsWith('/reject'))).toBe(false);
  fireEvent.change(within(dialog).getByLabelText(/Lý do/), {
    target: { value: 'Quyết định không khớp tên đề nghị' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Từ chối' }));
  await waitFor(() =>
    expect(mock.request).toHaveBeenCalledWith(
      '/platform-tenant/api/admin/tenant-change-requests/req-1/reject',
      expect.objectContaining({
        body: { version: 3, reason: 'Quyết định không khớp tên đề nghị' },
      }),
    ),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  fireEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));
  dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Duyệt và áp dụng' }));
  await waitFor(() => expect(onApplied).toHaveBeenCalled());
});

it('lets the association recall a submitted request to edit it, or cancel it, before the decision', async () => {
  respond({
    'GET /platform-tenant/api/tenants/tenant/change-requests': [
      request({ status: 'SUBMITTED', submittedAt: '2027-11-02T08:00:00Z' }),
    ],
    'POST /platform-tenant/api/tenants/tenant/change-requests/req-1/recall': request({
      version: 4,
    }),
  });
  render(<TenantVerifiedInfoPanel tenantId="tenant" profile={profile} />);
  expect(await screen.findByRole('button', { name: 'Hủy yêu cầu' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sửa yêu cầu' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Rút lại để sửa' }));
  await waitFor(() =>
    expect(mock.request).toHaveBeenCalledWith(
      '/platform-tenant/api/tenants/tenant/change-requests/req-1/recall',
      expect.objectContaining({ method: 'POST', body: { version: 3 } }),
    ),
  );
  expect(await screen.findByText(/Đã rút yêu cầu về để sửa/)).toBeInTheDocument();
});
