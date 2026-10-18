import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const companyId = '11111111-1111-4111-8111-111111111111';
const registrationId = '33333333-3333-4333-8333-333333333333';
const companyBase = `/company-membership/api/companies/${companyId}`;
const dossierBase = `/company-membership/api/business-registrations/${registrationId}`;
let server: ReturnType<typeof installIamServer>;
let company: Record<string, unknown>;
let profileRegistration: string | null;

beforeEach(() => {
  window.localStorage.clear();
  profileRegistration = registrationId;
  company = {
    companyId,
    displayName: 'Công ty thử nghiệm',
    legalName: 'Công ty TNHH thử nghiệm',
    taxId: '0123456789',
    status: 'ACTIVE',
    verifiedAt: '2026-10-15T08:00:00Z',
    email: 'company@example.test',
    phone: '0901234567',
    address: 'Hà Nội',
    foundedDate: '2019-01-01',
    description: 'Giới thiệu doanh nghiệp thử nghiệm.',
    version: 3,
    publicShowDescription: true,
    publicShowFoundedDate: true,
    publicShowEmail: false,
    publicShowPhone: false,
    publicShowAddress: false,
  };
  server = installIamServer({
    ...signedInHandlers(),
    [`GET ${companyBase}`]: () => ({
      status: 200,
      body: {
        company,
        industries: [{ industryId: 'industry', name: 'Công nghệ' }],
        registrationId: profileRegistration,
      },
    }),
    [`GET ${companyBase}/association-relationships`]: () => ({ status: 200, body: [] }),
    [`GET ${dossierBase}/documents`]: () => ({
      status: 200,
      body: [
        {
          documentId: 'legal',
          fileName: 'Giấy phép.pdf',
          documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
          uploadedAt: '2026-10-14T08:00:00Z',
        },
      ],
    }),
    [`GET ${dossierBase}`]: () => ({
      status: 200,
      body: {
        company,
        registration: {
          registrationId,
          status: 'APPROVED',
          createdAt: '2026-10-13T08:00:00Z',
          submittedAt: '2026-10-14T08:00:00Z',
          reviewedAt: '2026-10-15T08:00:00Z',
        },
      },
    }),
    [`GET ${dossierBase}/history`]: () => ({
      status: 200,
      body: [
        { toStatus: 'APPROVED', changedAt: '2026-10-15T08:00:00Z' },
        { toStatus: 'SUBMITTED', changedAt: '2026-10-14T08:00:00Z' },
      ],
    }),
  });
});

function open(section = '', path = '/business/company') {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(`${path}${section}`, {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: companyId,
    },
  });
}

it('groups company and account contacts separately and fetches the dossier only on demand', async () => {
  open();
  expect(await screen.findByRole('heading', { name: 'Công ty thử nghiệm' })).toBeVisible();
  expect(screen.getByText('Công ty TNHH thử nghiệm')).toBeVisible();
  expect(screen.getByText('company@example.test')).toBeVisible();
  expect(screen.getByText('0901234567')).toBeVisible();
  const representative = screen.getByRole('heading', { name: 'Người đại diện' }).closest('section');
  if (!representative) throw new Error('Missing representative section');
  expect(within(representative).getByText('Nguyễn Văn An')).toBeVisible();
  expect(within(representative).getByText('owner@example.com')).toBeVisible();
  expect(within(representative).getByText('Không có')).toBeVisible();
  expect(screen.getByText('Đang hoạt động')).toBeVisible();
  expect(screen.getByText(/SA duyệt ngày/)).toBeVisible();
  expect(server.callsTo(`GET ${dossierBase}/documents`)).toHaveLength(0);
  expect(screen.queryByText(/Bỏ ngành Công nghệ/)).not.toBeInTheDocument();
});

it('keeps missing company contact fields visible instead of hiding them', async () => {
  company = { ...company, email: null, phone: null, address: null };
  open();
  const panel = (await screen.findByRole('heading', { name: 'Thông tin doanh nghiệp' })).closest(
    'section',
  );
  if (!panel) throw new Error('Missing company information section');
  expect(within(panel).getAllByText('Không có')).toHaveLength(3);
  expect(within(panel).getByText('Số điện thoại doanh nghiệp')).toBeVisible();
});

it('opens its approved document inline with authentication, cleans the blob and stays in Business', async () => {
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = () => 'blob:business-dossier';
      static revokeObjectURL = revoke;
    },
  );
  const original = fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, options?: RequestInit) => {
    if (String(input).includes(`${dossierBase}/documents/legal/view`)) {
      expect(new Headers(options?.headers).get('Authorization')).toMatch(/^Bearer /);
      return Promise.resolve(
        new Response('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } }),
      );
    }
    return original(input, options);
  });
  try {
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name: 'Hồ sơ & giấy tờ' }));
    await user.click(await screen.findByRole('button', { name: 'Xem hồ sơ' }));
    await waitFor(() =>
      expect(screen.getByTitle('Giấy phép.pdf')).toHaveAttribute(
        'src',
        'blob:business-dossier#toolbar=0&navpanes=0',
      ),
    );
    expect(router.state.location.pathname).toBe('/business/company');
    expect(screen.queryByRole('button', { name: /Tải|Xóa tệp/ })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Đóng/ }));
    expect(revoke).toHaveBeenCalledWith('blob:business-dossier');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('retries a document-list failure without interpreting it as an empty dossier', async () => {
  let calls = 0;
  server.on(`GET ${dossierBase}/documents`, () =>
    ++calls === 1 ? { status: 503, body: { code: 'UNAVAILABLE' } } : { status: 200, body: [] },
  );
  const { user } = open('?section=documents');
  await user.click(await screen.findByRole('button', { name: 'Tải lại dữ liệu' }));
  expect(await screen.findByText('Chưa có tài liệu trong hồ sơ này.')).toBeVisible();
  expect(calls).toBe(2);
});

it('shows unavailable dossier guidance and never requests a guessed registration', async () => {
  profileRegistration = null;
  open('?section=documents');
  expect(await screen.findByText(/Chưa có hồ sơ đã duyệt được liên kết/)).toBeVisible();
  expect(
    server.requests.filter((request) =>
      request.path.startsWith('/company-membership/api/business-registrations/'),
    ),
  ).toHaveLength(0);
});

it('shows registration milestones in time order with Vietnamese status labels', async () => {
  open('?section=history');
  expect(await screen.findByText('Tạo hồ sơ')).toBeVisible();
  const timeline = screen.getByText('Tạo hồ sơ').closest('ol');
  if (!timeline) throw new Error('Missing registration timeline');
  expect(
    within(timeline)
      .getAllByRole('listitem')
      .map((item) => item.querySelector('p')?.textContent),
  ).toEqual(['Tạo hồ sơ', 'Đã gửi hồ sơ', 'Đã duyệt']);
  expect(screen.queryByText('APPROVED')).not.toBeInTheDocument();
  expect(server.callsTo(`GET ${dossierBase}/documents`)).toHaveLength(0);
});

it('previews only the anonymous public projection inside a modal without navigating away', async () => {
  server.on(`GET ${companyBase}/public-profile`, () => ({
    status: 200,
    body: {
      company: {
        displayName: 'Giới thiệu công khai',
        foundedDate: '2019-01-01',
        description: 'Nội dung công khai',
      },
      industries: [],
    },
  }));
  const { user, router } = open();
  await user.click(await screen.findByRole('button', { name: 'Xem trước trang công khai' }));
  const dialog = screen.getByRole('dialog', { name: 'Xem trước trang công khai' });
  expect(await within(dialog).findByText('Nội dung công khai')).toBeVisible();
  expect(within(dialog).queryByText('company@example.test')).not.toBeInTheDocument();
  expect(server.callsTo(`GET ${companyBase}/public-profile`)[0]?.authorization).toBeNull();
  expect(router.state.location.pathname).toBe('/business/company');
});

it('lets a suspended company read evidence while refusing edit and public preview actions', async () => {
  company = { ...company, status: 'SUSPENDED', statusReason: 'Cần kiểm tra hồ sơ' };
  const { user } = open();
  expect(await screen.findByRole('button', { name: 'Sửa thông tin' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Chỉnh sửa ngành nghề' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Xem trước trang công khai' })).toBeDisabled();
  await user.click(screen.getByRole('link', { name: 'Hồ sơ & giấy tờ' }));
  expect(await screen.findByRole('button', { name: 'Xem hồ sơ' })).toBeEnabled();
});

it('keeps the approved registration readable with inline viewing and no evidence editing', async () => {
  const { user, router } = open('', `/business-registration/${registrationId}`);
  await user.click(await screen.findByRole('button', { name: 'Giấy tờ đã gửi' }));
  expect(await screen.findByRole('button', { name: 'Xem hồ sơ' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /Tải|Xóa tệp|Sửa hồ sơ/ })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Chọn tệp/)).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe(`/business-registration/${registrationId}`);
});

it('shows an access error inside the document dialog instead of rendering a denied document', async () => {
  server.on(`GET ${dossierBase}/documents/legal/view`, () => ({
    status: 403,
    body: { code: 'REGISTRATION_OWNER_REQUIRED' },
  }));
  const { user } = open('?section=documents');
  await user.click(await screen.findByRole('button', { name: 'Xem hồ sơ' }));
  const dialog = screen.getByRole('dialog', { name: 'Giấy phép.pdf' });
  expect(await within(dialog).findByText(/Không mở được hồ sơ/)).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Thử lại' })).toBeEnabled();
  expect(within(dialog).queryByTitle('Giấy phép.pdf')).not.toBeInTheDocument();
});

it('saves public field consent with company version and can turn it off again', async () => {
  server.on(`PUT ${companyBase}/public-profile-settings`, (request) => {
    const values = request.body as Record<string, boolean | number>;
    expect(values.version).toBe(company.version);
    company = {
      ...company,
      publicShowDescription: values.showDescription,
      publicShowFoundedDate: values.showFoundedDate,
      publicShowEmail: values.showEmail,
      publicShowPhone: values.showPhone,
      publicShowAddress: values.showAddress,
      version: Number(company.version) + 1,
    };
    return { status: 200, body: company };
  });
  const { user } = open('?section=public');
  const email = await screen.findByRole('checkbox', { name: /Công khai email doanh nghiệp/ });
  expect(email).not.toBeChecked();
  await user.click(email);
  await user.click(screen.getByRole('button', { name: 'Lưu thiết lập' }));
  expect(await screen.findByText('Đã lưu thiết lập công khai.')).toBeVisible();
  expect(server.callsTo(`PUT ${companyBase}/public-profile-settings`)[0]?.body).toEqual({
    showDescription: true,
    showFoundedDate: true,
    showEmail: true,
    showPhone: false,
    showAddress: false,
    showRepresentative: false,
    version: 3,
  });
  await user.click(email);
  await user.click(screen.getByRole('button', { name: 'Lưu thiết lập' }));
  await waitFor(() =>
    expect(server.callsTo(`PUT ${companyBase}/public-profile-settings`)).toHaveLength(2),
  );
  expect(server.callsTo(`PUT ${companyBase}/public-profile-settings`)[1]?.body).toMatchObject({
    showEmail: false,
    version: 4,
  });
});

it('does not allow publishing missing data or private legal and account fields', async () => {
  company = { ...company, phone: null };
  open('?section=public');
  expect(
    await screen.findByRole('checkbox', { name: /Công khai số điện thoại doanh nghiệp/ }),
  ).toBeDisabled();
  expect(screen.getAllByRole('checkbox')).toHaveLength(6);
  expect(
    screen.queryByRole('checkbox', {
      name: /^Công khai (mã số thuế|giấy tờ|email tài khoản|số điện thoại tài khoản)/i,
    }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Lưu thiết lập' })).toBeDisabled();
});

it('keeps a failed public settings save visible and requires reload after a version conflict', async () => {
  server.on(`PUT ${companyBase}/public-profile-settings`, () => ({
    status: 409,
    body: { code: 'CONCURRENCY_CONFLICT' },
  }));
  const { user } = open('?section=public');
  await user.click(await screen.findByRole('checkbox', { name: /Công khai email doanh nghiệp/ }));
  await user.click(screen.getByRole('button', { name: 'Lưu thiết lập' }));
  expect(await screen.findByRole('button', { name: 'Tải lại dữ liệu' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Lưu thiết lập' })).toBeDisabled();
  expect(screen.queryByText('Đã lưu thiết lập công khai.')).not.toBeInTheDocument();
});

it('shows contact fields from the public API only when they are returned', async () => {
  server.on(`GET ${companyBase}/public-profile`, () => ({
    status: 200,
    body: {
      company: {
        displayName: 'Giới thiệu công khai',
        email: 'public@example.test',
        phone: '0909999999',
      },
      industries: [],
    },
  }));
  const { user } = open('?section=public');
  await user.click(await screen.findByRole('button', { name: 'Xem trước thông tin đã lưu' }));
  const dialog = screen.getByRole('dialog', { name: 'Xem trước trang công khai' });
  expect(await within(dialog).findByText('public@example.test')).toBeVisible();
  expect(within(dialog).getByText('0909999999')).toBeVisible();
  expect(within(dialog).queryByText('Ngày thành lập')).not.toBeInTheDocument();
  expect(within(dialog).queryByText('Giới thiệu')).not.toBeInTheDocument();
});

it('shows verified evidence and current representative only when supplied by the public API', async () => {
  server.on(`GET ${companyBase}/public-profile`, () => ({
    status: 200,
    body: {
      company: {
        displayName: 'Giới thiệu công khai',
        verified: true,
        representativeName: 'Tên từ IAM',
        email: 'public@example.test',
        phone: '+84901234567',
      },
      industries: [],
    },
  }));
  const { user } = open();
  await user.click(await screen.findByRole('button', { name: 'Xem trước trang công khai' }));
  const dialog = screen.getByRole('dialog', { name: 'Xem trước trang công khai' });
  expect(await within(dialog).findByText('Hồ sơ đã được nền tảng duyệt')).toBeVisible();
  expect(within(dialog).getByText('Tên từ IAM')).toBeVisible();
  expect(within(dialog).getByRole('link', { name: 'public@example.test' })).toHaveAttribute(
    'href',
    'mailto:public%40example.test',
  );
  expect(within(dialog).getByRole('link', { name: '+84901234567' })).toHaveAttribute(
    'href',
    'tel:+84901234567',
  );
  expect(within(dialog).queryByText('Nguyễn Văn An')).not.toBeInTheDocument();
  expect(within(dialog).queryByText('Kết nối trong B2B')).not.toBeInTheDocument();
});

it('offers the gated B2B route for another business and never a direct chat action', async () => {
  const target = '22222222-2222-4222-8222-222222222222';
  server.on(`GET /company-membership/api/companies/${target}/public-profile`, () => ({
    status: 200,
    body: { company: { displayName: 'Doanh nghiệp khác' }, industries: [] },
  }));
  open('', `/public/companies/${target}`);
  expect(await screen.findByRole('link', { name: 'Kết nối trong B2B' })).toHaveAttribute(
    'href',
    `/business/networking/companies/${target}`,
  );
  expect(
    screen.queryByRole('button', { name: /Chat|Nhắn tin|Gửi lời mời/ }),
  ).not.toBeInTheDocument();
});

it('lets a guest view public details and asks them to sign in before connecting', async () => {
  server.on(`GET ${companyBase}/public-profile`, () => ({
    status: 200,
    body: { company: { displayName: 'Giới thiệu công khai' }, industries: [] },
  }));
  renderApp(`/public/companies/${companyId}`);
  expect(await screen.findByRole('link', { name: 'Đăng nhập để kết nối' })).toHaveAttribute(
    'href',
    '/login',
  );
  expect(screen.queryByText('Kết nối trong B2B')).not.toBeInTheDocument();
});

it('persists explicit representative-name consent with no manual name or account contact input', async () => {
  server.on(`PUT ${companyBase}/public-profile-settings`, (request) => {
    expect(request.body).toMatchObject({ showRepresentative: true, version: 3 });
    company = { ...company, publicShowRepresentative: true, version: 4 };
    return { status: 200, body: company };
  });
  const { user } = open('?section=public');
  await user.click(await screen.findByRole('checkbox', { name: /Công khai tên người đại diện/ }));
  await user.click(screen.getByRole('button', { name: 'Lưu thiết lập' }));
  expect(await screen.findByText('Đã lưu thiết lập công khai.')).toBeVisible();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('selects catalogue industries while correcting a dossier and reuses them in the save payload', async () => {
  server.on(`GET ${dossierBase}`, () => ({
    status: 200,
    body: {
      registration: { registrationId, status: 'NEED_MORE_INFO', version: 2 },
      company: { ...company, status: 'PENDING_VERIFICATION' },
      industries: [{ industryId: 'industry-a', name: 'Ngành đã chọn' }],
    },
  }));
  server.on('GET /company-membership/api/industries', () => ({
    status: 200,
    body: [{ industryId: 'industry-b', code: 'TECH', name: 'Công nghệ mới', status: 'ACTIVE' }],
  }));
  server.on(`PUT ${dossierBase}`, (request) => {
    expect(request.body).toMatchObject({
      industryIds: ['industry-a', 'industry-b'],
      version: 2,
      companyVersion: 3,
    });
    return { status: 200, body: {} };
  });
  const { user } = open('', `/business-registration/${registrationId}`);
  await user.click(await screen.findByRole('button', { name: 'Bước 1: Thông tin doanh nghiệp' }));
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa thông tin' }));
  expect(screen.getByRole('button', { name: 'Bỏ ngành Ngành đã chọn' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Chọn ngành nghề' }));
  await user.click(await screen.findByRole('button', { name: 'Công nghệ mới · TECH' }));
  await user.click(screen.getByRole('button', { name: 'Lưu và tiếp tục' }));
  await waitFor(() => expect(server.callsTo(`PUT ${dossierBase}`)).toHaveLength(1));
});

it('explains an unavailable representative and reloads the real public API when IAM recovers', async () => {
  company = { ...company, publicShowRepresentative: true };
  let reads = 0;
  server.on(`GET ${companyBase}/public-profile`, () => ({
    status: 200,
    body: {
      company: {
        displayName: 'Giới thiệu công khai',
        ...(++reads > 1 ? { representativeName: 'Tên IAM vừa cập nhật' } : {}),
      },
      industries: [],
    },
  }));
  const { user } = open('?section=public');
  await user.click(await screen.findByRole('button', { name: 'Xem trước thông tin đã lưu' }));
  const dialog = screen.getByRole('dialog', { name: 'Xem trước trang công khai' });
  expect(
    await within(dialog).findByText(/chưa lấy được tên tài khoản đại diện từ IAM/),
  ).toBeVisible();
  expect(within(dialog).queryByText('Nguyễn Văn An')).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Tải lại bản xem trước' }));
  expect(await within(dialog).findByText('Tên IAM vừa cập nhật')).toBeVisible();
  expect(
    within(dialog).queryByText(/chưa lấy được tên tài khoản đại diện từ IAM/),
  ).not.toBeInTheDocument();
  expect(reads).toBe(2);
});

it('requires saving changed public settings before previewing and offers only one preview action', async () => {
  const { user } = open('?section=public');
  const preview = await screen.findByRole('button', { name: 'Xem trước thông tin đã lưu' });
  expect(preview).toBeEnabled();
  await user.click(screen.getByRole('checkbox', { name: /Công khai tên người đại diện/ }));
  expect(preview).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Xem trước trang công khai' }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/Bạn có thay đổi chưa lưu/)).toBeVisible();
});
