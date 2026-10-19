import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const member = '33333333-3333-4333-8333-333333333333';
const industryId = '44444444-4444-4444-8444-444444444444';
const base = '/company-membership/api/admin/industries';
const memberBase = `/company-membership/api/association/tenants/${tenant}/memberships/${member}`;
const industry = {
  industryId,
  code: 'TECH',
  name: 'Công nghệ',
  status: 'ACTIVE',
};
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  server = installIamServer({
    ...signedInHandlers(),
    [`GET ${base}`]: () => ({
      status: 200,
      body: { items: [industry], page: 1, pageSize: 20, total: 1 },
    }),
    [`GET ${memberBase}`]: () => ({
      status: 200,
      body: {
        membershipId: member,
        companyName: 'Minh Phát',
        status: 'PENDING_FEE',
        version: 1,
        tenantId: tenant,
      },
    }),
    [`GET ${memberBase}/profile`]: () => ({
      status: 200,
      body: {
        company: {
          displayName: 'Minh Phát',
          legalName: 'Công ty Minh Phát',
          taxId: '0123456789',
          address: 'Hà Nội',
          industries: [industry],
        },
        accounts: [{ displayName: 'Nguyễn An', email: 'owner@example.test', phone: '0901234567' }],
        registration: {
          status: 'APPROVED',
          reviewedAt: '2026-10-16T00:00:00Z',
          documents: [
            {
              documentId: 'document',
              fileName: 'Giấy đăng ký.pdf',
              contentType: 'application/pdf',
            },
          ],
        },
      },
    }),
    [`GET ${memberBase}/package-history`]: () => ({
      status: 200,
      body: [{ packageName: 'Gói kết nối', status: 'PAID', billingInvoiceId: 'invoice' }],
    }),
  });
});
function open(path: string, association = false) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, {
    storage,
    accessContext: association
      ? { status: 'resolved', role: 'ASSOCIATION_ADMIN', scopeType: 'TENANT', scopeId: tenant }
      : { status: 'resolved', role: 'SUPER_ADMIN', scopeType: 'PLATFORM', scopeId: null },
  });
}
it('SA creates an industry in a dialog and edits its name without changing the code', async () => {
  server.on(`POST ${base}`, (request) => {
    expect(request.body).toEqual({
      code: 'NEW',
      name: 'Ngành mới',
      status: 'ACTIVE',
    });
    return { status: 201, body: industry };
  });
  const { user } = open('/admin/industries');
  await screen.findByText('Công nghệ');
  await user.click(screen.getByRole('button', { name: 'Thêm ngành nghề' }));
  expect(screen.queryByText(/Ngành cha/)).not.toBeInTheDocument();
  let dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText('Mã ngành'), 'NEW');
  await user.type(within(dialog).getByLabelText('Tên ngành nghề'), 'Ngành mới');
  await user.click(within(dialog).getByRole('button', { name: 'Lưu ngành nghề' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: 'Sửa' }));
  dialog = screen.getByRole('dialog');
  expect(within(dialog).getByLabelText('Mã ngành')).toBeDisabled();
  server.on(`PUT ${base}/${industryId}`, (request) => {
    expect(request.body).toEqual({ ...industry, industryId: undefined, name: 'Công nghệ mới' });
    return { status: 200, body: industry };
  });
  await user.clear(within(dialog).getByLabelText('Tên ngành nghề'));
  await user.type(within(dialog).getByLabelText('Tên ngành nghề'), 'Công nghệ mới');
  await user.click(within(dialog).getByRole('button', { name: 'Lưu ngành nghề' }));
  await waitFor(() => expect(server.callsTo(`PUT ${base}/${industryId}`)).toHaveLength(1));
});
it('SA can disable and reactivate a catalog industry', async () => {
  let current = { ...industry };
  server.on(`GET ${base}`, () => ({ status: 200, body: { items: [current], total: 1 } }));
  server.on(`PUT ${base}/${industryId}`, (request) => {
    expect(request.body).not.toHaveProperty('industryId');
    expect(request.body).not.toHaveProperty('parentIndustryId');
    current = { ...current, status: (request.body as typeof industry).status };
    return { status: 200, body: current };
  });
  const { user } = open('/admin/industries');
  await screen.findByText('Công nghệ');
  await user.click(screen.getByRole('button', { name: 'Ngừng dùng' }));
  await user.click(await screen.findByRole('button', { name: 'Kích hoạt lại' }));
  await screen.findByRole('button', { name: 'Ngừng dùng' });
  expect(server.callsTo(`PUT ${base}/${industryId}`)).toHaveLength(2);
});
it('shows company tax ID and live Business contact without the retired contact form', async () => {
  const { user } = open(`/association/memberships/${member}`, true);
  await screen.findByText('0123456789');
  expect(screen.getByText('Nguyễn An')).toBeVisible();
  expect(screen.getByText('Tên người đại diện')).toBeVisible();
  expect(screen.getByText('0901234567')).toBeVisible();
  expect(screen.getByText('Công nghệ')).toBeVisible();
  expect(screen.getByText('Hà Nội')).toBeVisible();
  expect(screen.queryByText('Liên hệ hội viên')).not.toBeInTheDocument();
  expect(screen.queryByText(/Mã tài khoản tham chiếu/)).not.toBeInTheDocument();
  expect(screen.queryByText('Chức danh')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Xem thanh toán' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Tải xuống/ })).not.toBeInTheDocument();
  expect(server.requests.some((x) => x.path === `${memberBase}/contacts`)).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Lịch sử gói' }));
  await screen.findByText('Gói kết nối');
  expect(screen.getByRole('link', { name: 'Xem hóa đơn' })).toHaveAttribute(
    'href',
    '/association/billing/invoices/invoice',
  );
});
it('opens a dossier in the platform and releases its binary URL when closed', async () => {
  const create = vi.fn(() => 'blob:document');
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  const originalFetch = fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, options?: RequestInit) => {
    if (String(input).includes(`${memberBase}/documents/document/view`)) {
      expect(new Headers(options?.headers).get('Authorization')).toMatch(/^Bearer /);
      return Promise.resolve(
        new Response('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } }),
      );
    }
    return originalFetch(input, options);
  });
  const { user } = open(`/association/memberships/${member}`, true);
  await user.click(await screen.findByRole('button', { name: 'Xem hồ sơ' }));
  await waitFor(() =>
    expect(screen.getByTitle('Giấy đăng ký.pdf')).toHaveAttribute(
      'src',
      'blob:document#toolbar=0&navpanes=0',
    ),
  );
  expect(screen.queryByRole('button', { name: /Tải xuống/ })).not.toBeInTheDocument();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Đóng/ }));
  expect(revoke).toHaveBeenCalledWith('blob:document');
});
it('fails closed on profile denial and never requests the document', async () => {
  server.on(`GET ${memberBase}/profile`, () => ({
    status: 403,
    body: { code: 'ASSOCIATION_ADMIN_REQUIRED' },
  }));
  open(`/association/memberships/${member}`, true);
  await waitFor(() => expect(server.callsTo(`GET ${memberBase}/profile`)).toHaveLength(1));
  expect(screen.queryByRole('button', { name: 'Xem hồ sơ' })).not.toBeInTheDocument();
  expect(screen.queryByText('0123456789')).not.toBeInTheDocument();
});
