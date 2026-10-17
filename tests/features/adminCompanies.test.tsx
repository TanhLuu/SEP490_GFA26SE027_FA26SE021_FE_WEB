import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const companyId = '11111111-1111-4111-8111-111111111111';
const tenantId = '22222222-2222-4222-8222-222222222222';
const registrationId = '33333333-3333-4333-8333-333333333333';
const api = '/company-membership/api/admin/companies';
const item = {
  companyId,
  displayName: 'Minh Phát',
  legalName: 'Công ty Minh Phát',
  taxId: '0123456789',
  status: 'ACTIVE',
  verifiedAt: '2026-10-14T00:00:00Z',
  activeMemberships: 2,
};
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    [`GET ${api}`]: () => ({
      status: 200,
      body: { items: [item], page: 1, pageSize: 20, total: 21 },
    }),
    [`GET ${api}/${companyId}`]: () => ({
      status: 200,
      body: {
        profile: {
          company: { ...item, email: 'contact@example.test', phone: null, address: 'Hà Nội' },
          industries: [{ industryId: 'industry', name: 'Công nghệ' }],
        },
        registrationId,
        memberships: [{ membershipId: 'member', tenantId, status: 'ACTIVE' }],
      },
    }),
    [`GET /iam/api/admin/companies/${companyId}/owners`]: () => ({
      status: 200,
      body: [
        {
          accountId: 'owner-account',
          displayName: 'Nguyễn An',
          email: 'owner@example.test',
          phone: '0901234567',
          status: 'SUSPENDED',
          statusReason: 'Lộ mật khẩu',
        },
      ],
    }),
    [`GET /platform-tenant/api/admin/tenants/${tenantId}`]: () => ({
      status: 200,
      body: { tenantId, legalName: 'Hiệp hội Công nghệ', profile: null },
    }),
    [`GET /company-membership/api/admin/business-registrations/${registrationId}`]: () => ({
      status: 200,
      body: {
        registration: {
          registrationId,
          status: 'APPROVED',
          version: 1,
          createdAt: '2026-10-10T00:00:00Z',
          submittedAt: '2026-10-11T00:00:00Z',
          reviewedAt: '2026-10-14T00:00:00Z',
        },
        company: item,
      },
    }),
    [`GET /company-membership/api/admin/business-registrations/${registrationId}/history`]: () => ({
      status: 200,
      body: [
        { fromStatus: 'UNDER_REVIEW', toStatus: 'APPROVED', changedAt: '2026-10-14T00:00:00Z' },
      ],
    }),
    [`GET /company-membership/api/admin/business-registrations/${registrationId}/documents`]:
      () => ({ status: 200, body: [] }),
  });
});
function open(path: string, owner = false) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, {
    storage,
    accessContext: owner
      ? { status: 'resolved', role: 'BUSINESS_OWNER', scopeType: 'COMPANY', scopeId: companyId }
      : { status: 'resolved', role: 'SUPER_ADMIN', scopeType: 'PLATFORM', scopeId: null },
  });
}
it('exposes the SA directory in navigation and lists verified company facts', async () => {
  open('/admin/companies');
  expect(await screen.findByRole('cell', { name: 'Minh Phát' })).toBeVisible();
  expect(screen.getByRole('cell', { name: '0123456789' })).toBeVisible();
  expect(screen.getByRole('cell', { name: '2' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Xem Minh Phát' })).toHaveAttribute(
    'href',
    `/admin/companies/${companyId}`,
  );
  const navigation = screen.getByRole('navigation', { name: 'Điều hướng Quản trị nền tảng' });
  expect(within(navigation).getByRole('link', { name: 'Doanh nghiệp' })).toHaveAttribute(
    'href',
    '/admin/companies',
  );
  expect(within(navigation).queryByText('Hồ sơ doanh nghiệp')).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Doanh nghiệp đã duyệt' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});
it('sends name/tax search and status filters and resets pagination', async () => {
  const { user } = open('/admin/companies');
  await screen.findByRole('cell', { name: 'Minh Phát' });
  await user.click(screen.getByRole('button', { name: 'Sau' }));
  await waitFor(() => expect(screen.getByText('Trang 2 · 21 kết quả')).toBeVisible());
  await user.type(screen.getByLabelText('Tên doanh nghiệp hoặc mã số thuế'), 'minh');
  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'SUSPENDED');
  await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
  await waitFor(() => expect(screen.getByText('Trang 1 · 21 kết quả')).toBeVisible());
  const calls = vi
    .mocked(fetch)
    .mock.calls.map(([url]) => new URL(String(url), 'http://localhost'));
  expect(
    calls.some(
      (url) =>
        url.pathname === api &&
        url.searchParams.get('search') === 'minh' &&
        url.searchParams.get('status') === 'SUSPENDED' &&
        url.searchParams.get('page') === '1',
    ),
  ).toBe(true);
});
it('shows flat company information, evidence and timeline in one detail page', async () => {
  open(`/admin/companies/${companyId}`);
  expect(await screen.findByText('contact@example.test')).toBeVisible();
  expect(await screen.findByText('Nguyễn An')).toBeVisible();
  expect(screen.getByText('Tên người đại diện')).toBeVisible();
  expect(screen.getByText('owner@example.test')).toBeVisible();
  expect(screen.getByText(/Ngành nghề: Công nghệ/)).toBeVisible();
  expect(screen.getByText('Số điện thoại doanh nghiệp')).toBeVisible();
  expect(screen.getByText('Không có')).toBeVisible();
  expect(await screen.findByRole('link', { name: 'Hiệp hội Công nghệ' })).toHaveAttribute(
    'href',
    `/admin/tenants/${tenantId}`,
  );
  expect(await screen.findByRole('heading', { name: 'Tài liệu minh chứng' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Lịch sử' })).toBeVisible();
  expect(screen.getByText('Tạo hồ sơ')).toBeVisible();
  expect(screen.getByText('Đã gửi hồ sơ')).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Kiểm tra quyền doanh nghiệp' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: 'Xem hồ sơ đăng ký và giấy tờ' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText('hidden-account')).not.toBeInTheDocument();
});
it('handles empty results without suggesting unverified companies are verified', async () => {
  server.on(`GET ${api}`, () => ({
    status: 200,
    body: { items: [], page: 1, pageSize: 20, total: 0 },
  }));
  open('/admin/companies');
  expect(await screen.findByText('Không có doanh nghiệp khớp bộ lọc.')).toBeVisible();
});
it('handles a company that is missing or not approved', async () => {
  server.on(`GET ${api}/${companyId}`, () => ({
    status: 404,
    body: { code: 'COMPANY_NOT_FOUND' },
  }));
  open(`/admin/companies/${companyId}`);
  expect(await screen.findByText('Doanh nghiệp không tồn tại hoặc chưa được duyệt.')).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Xem hồ sơ đăng ký và giấy tờ' }),
  ).not.toBeInTheDocument();
});
it('does not fetch the SA directory for a Business Owner', async () => {
  open('/admin/companies', true);
  expect(
    await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
  ).toBeVisible();
  expect(server.callsTo(`GET ${api}`)).toHaveLength(0);
});

it('opens approved evidence inline with authenticated access and no download link', async () => {
  const base = `/company-membership/api/admin/business-registrations/${registrationId}`;
  server.on(`GET ${base}`, () => ({
    status: 200,
    body: {
      registration: { registrationId, status: 'APPROVED', version: 1 },
      company: item,
    },
  }));
  server.on(`GET ${base}/history`, () => ({ status: 200, body: [] }));
  server.on(`GET ${base}/documents`, () => ({
    status: 200,
    body: [{ documentId: 'legal', fileName: 'Giấy đăng ký.pdf', contentType: 'application/pdf' }],
  }));
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = () => 'blob:sa-dossier';
      static revokeObjectURL = revoke;
    },
  );
  const original = fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, options?: RequestInit) => {
    if (String(input).includes(`${base}/documents/legal/view`)) {
      expect(new Headers(options?.headers).get('Authorization')).toMatch(/^Bearer /);
      return Promise.resolve(
        new Response('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } }),
      );
    }
    return original(input, options);
  });
  try {
    const { user } = open(`/admin/company-registrations/${registrationId}`);
    await user.click(await screen.findByRole('button', { name: 'Xem hồ sơ' }));
    await waitFor(() =>
      expect(screen.getByTitle('Giấy đăng ký.pdf')).toHaveAttribute(
        'src',
        'blob:sa-dossier#toolbar=0&navpanes=0',
      ),
    );
    expect(screen.queryByRole('button', { name: /Tải/ })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Đóng/ }));
    expect(revoke).toHaveBeenCalledWith('blob:sa-dossier');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('preserves company facts when IAM contact lookup fails', async () => {
  server.on(`GET /iam/api/admin/companies/${companyId}/owners`, () => ({
    status: 503,
    body: { code: 'UNAVAILABLE' },
  }));
  open(`/admin/companies/${companyId}`);
  expect(await screen.findByText('0123456789')).toBeVisible();
  expect(screen.getByText(/Ngành nghề: Công nghệ/)).toBeVisible();
  expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
});

it('switches between review and verified companies in one workspace and retains URL history', async () => {
  server.on('GET /company-membership/api/admin/business-registrations', () => ({
    status: 200,
    body: { items: [{ registrationId, status: 'SUBMITTED' }], page: 1, pageSize: 20, total: 1 },
  }));
  const { user, router } = open('/admin/companies');
  await screen.findByRole('cell', { name: 'Minh Phát' });
  await user.click(screen.getByRole('tab', { name: 'Hồ sơ đăng ký' }));
  expect(await screen.findByRole('link', { name: 'Xem hồ sơ' })).toHaveAttribute(
    'href',
    `/admin/companies/registrations/${registrationId}`,
  );
  expect(router.state.location.search).toBe('?tab=registrations');
  expect(screen.getByRole('option', { name: 'Đang xét duyệt' })).toHaveValue('UNDER_REVIEW');
  await user.click(screen.getByRole('tab', { name: 'Doanh nghiệp đã duyệt' }));
  expect(await screen.findByRole('cell', { name: 'Minh Phát' })).toBeVisible();
  expect(router.state.location.search).toBe('');
});
it('redirects the old registration queue to the unified workspace', async () => {
  server.on('GET /company-membership/api/admin/business-registrations', () => ({
    status: 200,
    body: { items: [], total: 0 },
  }));
  const { router } = open('/admin/company-registrations');
  expect(await screen.findByText('Không có hồ sơ khớp bộ lọc.')).toBeVisible();
  expect(router.state.location.pathname).toBe('/admin/companies');
  expect(router.state.location.search).toBe('?tab=registrations');
});
it('does not show removed contact labels, product catalogue or visibility configuration', async () => {
  open(`/admin/companies/${companyId}`);
  await screen.findByText('contact@example.test');
  for (const name of ['Liên hệ', 'Sản phẩm / dịch vụ', 'Phạm vi hiển thị'])
    expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();
  expect(screen.queryByText('Liên hệ kinh doanh')).not.toBeInTheDocument();
});

it('keeps review reasons and sends the current version from the unified detail', async () => {
  const base = `/company-membership/api/admin/business-registrations/${registrationId}`;
  server.on(`GET ${base}`, () => ({
    status: 200,
    body: { registration: { registrationId, status: 'UNDER_REVIEW', version: 4 }, company: item },
  }));
  server.on(`POST ${base}/request-more-info`, () => ({ status: 200, body: {} }));
  const { user } = open(`/admin/companies/registrations/${registrationId}`);
  const button = await screen.findByRole('button', { name: 'Yêu cầu bổ sung' });
  await user.click(button);
  const dialog = screen.getByRole('dialog', { name: 'Yêu cầu bổ sung' });
  expect(within(dialog).getByRole('button', { name: 'Gửi yêu cầu bổ sung' })).toBeDisabled();
  await user.type(within(dialog).getByLabelText(/Nội dung cần bổ sung/), 'Giấy phép cần rõ hơn');
  await user.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu bổ sung' }));
  await waitFor(() => expect(server.callsTo(`POST ${base}/request-more-info`)).toHaveLength(1));
  expect(server.callsTo(`POST ${base}/request-more-info`)[0]?.body).toEqual({
    version: 4,
    reason: 'Giấy phép cần rõ hơn',
  });
});

it('suspends and restores the company with a reason, separately from owner accounts', async () => {
  let status = 'ACTIVE';
  let version = 4;
  const detail = () => ({
    status: 200,
    body: {
      profile: {
        company: {
          ...item,
          status,
          version,
          statusReason: status === 'SUSPENDED' ? 'Hồ sơ sai sự thật' : null,
          statusChangedAt: status === 'SUSPENDED' ? '2026-10-16T00:00:00Z' : null,
        },
        industries: [],
      },
      registrationId: null,
      memberships: [],
    },
  });
  server.on(`GET ${api}/${companyId}`, detail);
  server.on(`POST ${api}/${companyId}/suspend`, () => {
    status = 'SUSPENDED';
    version += 1;
    return { status: 200, body: {} };
  });
  server.on(`POST ${api}/${companyId}/restore`, () => ({
    status: 409,
    body: { code: 'BILLING_UNAVAILABLE' },
  }));
  const { user } = open(`/admin/companies/${companyId}`);
  // The company is active while its only owner account is locked: both facts are visible.
  expect(
    await screen.findByText('Doanh nghiệp đang hoạt động — tài khoản đại diện này bị khóa.'),
  ).toBeVisible();
  expect(screen.getByText('Lộ mật khẩu')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Quản lý tài khoản' })).toHaveAttribute(
    'href',
    '/admin/accounts/owner-account',
  );
  await user.click(screen.getByRole('button', { name: 'Đình chỉ doanh nghiệp' }));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Lý do/), 'Hồ sơ sai sự thật');
  await user.click(within(dialog).getByRole('button', { name: 'Đình chỉ doanh nghiệp' }));
  expect(await screen.findByText('Hồ sơ sai sự thật')).toBeVisible();
  expect(server.callsTo(`POST ${api}/${companyId}/suspend`)[0]?.body).toEqual({
    reason: 'Hồ sơ sai sự thật',
    version: 4,
  });
  expect(screen.queryByText(/tài khoản đại diện này bị khóa/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Khôi phục doanh nghiệp' }));
  const restore = await screen.findByRole('dialog');
  await user.type(within(restore).getByLabelText(/Lý do/), 'Đã bổ sung hồ sơ');
  await user.click(within(restore).getByRole('button', { name: 'Khôi phục doanh nghiệp' }));
  expect(await screen.findByText(/Chưa kiểm tra được hóa đơn đã thanh toán/)).toBeVisible();
  expect(server.callsTo(`POST ${api}/${companyId}/restore`)[0]?.body).toEqual({
    reason: 'Đã bổ sung hồ sơ',
    version: 5,
  });
});
