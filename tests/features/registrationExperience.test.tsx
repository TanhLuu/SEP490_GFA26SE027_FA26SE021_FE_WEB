import { documentChecklist, legalType } from '../mocks/registrationDocuments';
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { accountProfile } from '../mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const companyId = '11111111-1111-4111-8111-111111111111';
const registrationId = '33333333-3333-4333-8333-333333333333';
const company = {
  companyId,
  displayName: 'Doanh nghiệp thử nghiệm',
  legalName: 'Công ty thử nghiệm',
  taxId: '0123456789',
  status: 'ACTIVE',
  version: 4,
};
const admin = {
  status: 'resolved',
  role: 'SUPER_ADMIN',
  scopeType: 'PLATFORM',
  scopeId: null,
} as const;
const registrationPath = '/company-membership/api/business-registrations/' + registrationId;
const adminPath = '/company-membership/api/admin/business-registrations/' + registrationId;
let server: ReturnType<typeof installIamServer>;
let registration: Record<string, unknown>;
let uploadedCodes: string[];
beforeEach(() => {
  uploadedCodes = [];
  registration = { registrationId, status: 'UNDER_REVIEW', version: 7 };
  server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me': () => ({
      status: 200,
      body: accountProfile({ onboardingRole: 'BUSINESS_OWNER' }),
    }),
    'GET /company-membership/api/business-registrations/mine': () => ({
      status: 200,
      body: { items: [], total: 0 },
    }),
    ['GET ' + registrationPath]: () => ({
      status: 200,
      body: { registration, company, documentChecklist: documentChecklist(uploadedCodes) },
    }),
    ['GET ' + registrationPath + '/history']: () => ({ status: 200, body: [] }),
    ['GET ' + registrationPath + '/documents']: () => ({ status: 200, body: [] }),
    ['GET ' + adminPath]: () => ({
      status: 200,
      body: { registration, company, documentChecklist: documentChecklist(uploadedCodes) },
    }),
    ['GET ' + adminPath + '/history']: () => ({ status: 200, body: [] }),
    ['GET ' + adminPath + '/documents']: () => ({ status: 200, body: [] }),
    ['GET /company-membership/api/companies/' + companyId]: () => ({
      status: 200,
      body: { company, industries: [] },
    }),
  });
});
function open(path: string, superAdmin = false) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, ...(superAdmin ? { accessContext: admin } : {}) });
}

it('provides account access and logout on the first business profile screen without a sidebar', async () => {
  const { user, router, session } = open('/business-registration');
  await screen.findByRole('heading', { name: 'Đăng ký doanh nghiệp' });
  // The checklist renders once the saved registration has loaded, after the heading.
  expect(await screen.findByRole('complementary', { name: 'Chuẩn bị hồ sơ' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: /Quản trị/ })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Menu người dùng' }));
  expect(
    within(screen.getByRole('navigation', { name: 'Tùy chọn người dùng' })).getByRole('link', {
      name: 'Tài khoản',
    }),
  ).toHaveAttribute('href', '/account');
  expect(await screen.findByRole('group', { name: 'Thông tin doanh nghiệp' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Tham chiếu logo đã lưu')).not.toBeInTheDocument();
  await user.click(
    within(screen.getByRole('navigation', { name: 'Tùy chọn người dùng' })).getByRole('link', {
      name: 'Tài khoản',
    }),
  );
  await screen.findByRole('heading', { name: 'Tài khoản của tôi' });
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Đăng xuất' }));
  await waitFor(() => expect(session.getSnapshot().status).toBe('unauthenticated'));
  expect(router.state.location.pathname).toBe('/login');
});

it('continues from approval to the association directory only after IAM confirms company access', async () => {
  registration = { ...registration, status: 'APPROVED' };
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const { router, session } = open('/business-registration/' + registrationId);
  expect(await screen.findByText(/Hệ thống đang hoàn tất quyền truy cập/)).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/business-registration/' + registrationId);
  expect(session.getSnapshot().accessContext.status).toBe('onboarding');
  server.on('GET /iam/api/accounts/me/company-access', () => ({
    status: 200,
    body: {
      scopeType: 'COMPANY',
      scopeId: companyId,
      roles: [{ code: 'BUSINESS_OWNER', type: 'SYSTEM' }],
      permissions: [],
      mfaVerified: false,
    },
  }));
  server.on('GET /platform-tenant/api/associations', () => ({
    status: 200,
    body: {
      items: [
        {
          tenantId: '22222222-2222-4222-8222-222222222222',
          displayName: 'Hiệp hội đang hoạt động',
        },
      ],
      page: 1,
      pageSize: 20,
      totalCount: 1,
      totalPages: 1,
    },
  }));
  await act(async () => {
    vi.advanceTimersByTime(5_000);
  });
  expect(
    await screen.findByRole('button', { name: 'Hiệp hội đang hoạt động' }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/business/membership-applications/new');
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
});

it('detects a pending dossier becoming approved and opens associations without a click', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  registration = { ...registration, status: 'SUBMITTED' };
  const { router } = open('/business-registration/' + registrationId);
  await screen.findByText('Đã gửi hồ sơ');
  registration = { ...registration, status: 'APPROVED' };
  server.on('GET /iam/api/accounts/me/company-access', () => ({
    status: 200,
    body: {
      scopeType: 'COMPANY',
      scopeId: companyId,
      roles: [{ code: 'BUSINESS_OWNER', type: 'SYSTEM' }],
      permissions: [],
      mfaVerified: false,
    },
  }));
  server.on('GET /platform-tenant/api/associations', () => ({
    status: 200,
    body: {
      items: [{ tenantId: companyId, displayName: 'Hiệp hội mới' }],
      page: 1,
      pageSize: 20,
      totalCount: 1,
      totalPages: 1,
    },
  }));
  await act(async () => {
    vi.advanceTimersByTime(5_000);
  });
  expect(await screen.findByRole('button', { name: 'Hiệp hội mới' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/business/membership-applications/new');
  expect(server.requests.some((r) => r.method === 'POST' && r.path.endsWith('/approve'))).toBe(
    false,
  );
});

it('checks approval on the own-dossier list without creating or resubmitting a dossier', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  let status = 'UNDER_REVIEW';
  server.on('GET /company-membership/api/business-registrations/mine', () => ({
    status: 200,
    body: {
      items: [{ registrationId, companyId, displayName: 'Công ty thử nghiệm', status }],
      total: 1,
    },
  }));
  const { router } = open('/business-registration');
  await screen.findByRole('link', { name: 'Mở hồ sơ' });
  status = 'APPROVED';
  server.on('GET /iam/api/accounts/me/company-access', () => ({
    status: 200,
    body: {
      scopeType: 'COMPANY',
      scopeId: companyId,
      roles: [{ code: 'BUSINESS_OWNER', type: 'SYSTEM' }],
      permissions: [],
    },
  }));
  await act(async () => {
    vi.advanceTimersByTime(5_000);
  });
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/business/membership-applications/new'),
  );
  expect(server.callsTo('POST /company-membership/api/business-registrations')).toHaveLength(0);
});

it('pauses background approval checks and checks again when the tab becomes visible', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  registration = { ...registration, status: 'UNDER_REVIEW' };
  const { unmount } = open('/business-registration/' + registrationId);
  await screen.findByText('Đang xét duyệt');
  const calls = server.callsTo('GET ' + registrationPath).length;
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  await act(async () => {
    vi.advanceTimersByTime(10_000);
  });
  expect(server.callsTo('GET ' + registrationPath)).toHaveLength(calls);
  visibility.mockReturnValue('visible');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  await waitFor(() => expect(server.callsTo('GET ' + registrationPath)).toHaveLength(calls + 1));
  unmount();
  await act(async () => {
    vi.advanceTimersByTime(10_000);
  });
  expect(server.callsTo('GET ' + registrationPath)).toHaveLength(calls + 1);
});

it('goes back without a decision and submits only a reasoned supplement request; rejection is absent', async () => {
  server.on('POST ' + adminPath + '/request-more-info', (request) => {
    registration = {
      ...registration,
      status: 'NEED_MORE_INFO',
      version: 8,
      decisionReason: (request.body as { reason: string }).reason,
    };
    return {
      status: 200,
      body: { registration, company, documentChecklist: documentChecklist(uploadedCodes) },
    };
  });
  const { user } = open('/admin/companies/registrations/' + registrationId, true);
  await user.click(await screen.findByRole('tab', { name: 'Hiệp hội tham gia & Đăng ký' }));
  await user.click(await screen.findByRole('button', { name: 'Yêu cầu bổ sung' }));
  expect(screen.queryByRole('button', { name: 'Từ chối hồ sơ' })).not.toBeInTheDocument();
  let dialog = screen.getByRole('dialog', { name: 'Yêu cầu bổ sung' });
  expect(within(dialog).getByRole('button', { name: 'Gửi yêu cầu bổ sung' })).toBeDisabled();
  await user.click(within(dialog).getByRole('button', { name: 'Quay lại' }));
  expect(server.callsTo('POST ' + adminPath + '/request-more-info')).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Yêu cầu bổ sung' }));
  dialog = screen.getByRole('dialog', { name: 'Yêu cầu bổ sung' });
  await user.type(
    within(dialog).getByLabelText(/Nội dung cần bổ sung/),
    '  Giấy tờ không hợp lệ  ',
  );
  await user.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu bổ sung' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(server.callsTo('POST ' + adminPath + '/request-more-info')[0]?.body).toEqual({
    version: 7,
    reason: 'Giấy tờ không hợp lệ',
  });
  expect(server.requests.some((r) => r.path.endsWith('/cancel'))).toBe(false);
});

it('keeps a failed supplement decision open and does not replay it', async () => {
  server.on('POST ' + adminPath + '/request-more-info', () => ({
    status: 409,
    body: { code: 'CONCURRENCY_CONFLICT' },
  }));
  const { user } = open('/admin/companies/registrations/' + registrationId, true);
  await user.click(await screen.findByRole('tab', { name: 'Hiệp hội tham gia & Đăng ký' }));
  await user.click(await screen.findByRole('button', { name: 'Yêu cầu bổ sung' }));
  const dialog = screen.getByRole('dialog', { name: 'Yêu cầu bổ sung' });
  await user.type(within(dialog).getByLabelText(/Nội dung cần bổ sung/), 'Bổ sung trang còn thiếu');
  await user.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu bổ sung' }));
  await waitFor(() =>
    expect(within(dialog).getByRole('button', { name: 'Gửi yêu cầu bổ sung' })).toBeDisabled(),
  );
  expect(server.callsTo('POST ' + adminPath + '/request-more-info')).toHaveLength(1);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(within(dialog).getByText(/Dữ liệu đã thay đổi/)).toBeInTheDocument();
});

it('shows the latest supplement reason from history for existing returned dossiers', async () => {
  registration = { ...registration, status: 'NEED_MORE_INFO', decisionReason: null };
  server.on('GET ' + registrationPath + '/history', () => ({
    status: 200,
    body: [
      { toStatus: 'NEED_MORE_INFO', reason: 'Nội dung cũ', changedAt: '2026-10-15T00:00:00Z' },
      {
        toStatus: 'NEED_MORE_INFO',
        reason: 'Bổ sung trang mới nhất',
        changedAt: '2026-10-16T00:00:00Z',
      },
    ],
  }));
  open('/business-registration/' + registrationId);
  const title = await screen.findByText('Nội dung cần bổ sung');
  await waitFor(() =>
    expect(title.closest('[role="status"]')).toHaveTextContent('Bổ sung trang mới nhất'),
  );
});

it('deletes old evidence only after confirmation and refreshes the dossier version and list', async () => {
  registration = { ...registration, status: 'NEED_MORE_INFO' };
  uploadedCodes = [legalType.code];
  let documents = [
    {
      documentId: companyId,
      fileName: 'old.pdf',
      documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
      documentTypeName: 'Giấy chứng nhận đăng ký doanh nghiệp',
      isRequired: true,
    },
  ];
  server.on('GET ' + registrationPath + '/documents', () => ({ status: 200, body: documents }));
  server.on('DELETE ' + registrationPath + '/documents/' + companyId, () => {
    documents = [];
    uploadedCodes = [];
    registration = { ...registration, version: 8 };
    return { status: 204 };
  });
  const { user } = open('/business-registration/' + registrationId);
  await user.click(await screen.findByRole('button', { name: 'Xóa tệp old.pdf' }));
  let dialog = screen.getByRole('dialog', { name: 'Xóa giấy tờ' });
  await user.click(within(dialog).getByRole('button', { name: 'Quay lại' }));
  expect(server.callsTo('DELETE ' + registrationPath + '/documents/' + companyId)).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Xóa tệp old.pdf' }));
  dialog = screen.getByRole('dialog', { name: 'Xóa giấy tờ' });
  await user.click(within(dialog).getByRole('button', { name: 'Xóa tệp' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Xóa tệp old.pdf' })).not.toBeInTheDocument(),
  );
  expect(server.callsTo('DELETE ' + registrationPath + '/documents/' + companyId)[0]?.body).toEqual(
    { version: 7 },
  );
  await user.click(screen.getByRole('button', { name: 'Bước 3: Kiểm tra và gửi' }));
  expect(screen.getByRole('button', { name: 'Bước 3: Kiểm tra và gửi' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Gửi lại' })).not.toBeInTheDocument();
});

it.each(['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'])(
  'cannot delete evidence from a %s dossier',
  async (status) => {
    registration = { ...registration, status };
    server.on('GET ' + registrationPath + '/documents', () => ({
      status: 200,
      body: [{ documentId: companyId, fileName: 'old.pdf' }],
    }));
    const { user } = open('/business-registration/' + registrationId);
    await user.click(await screen.findByRole('button', { name: 'Giấy tờ đã gửi' }));
    await screen.findByRole('button', { name: 'Xem hồ sơ' });
    expect(screen.queryByLabelText('Tệp tài liệu')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Xóa tệp/ })).not.toBeInTheDocument();
  },
);

it('keeps an unuploaded file out of the review and submits only after the saved document is refreshed', async () => {
  registration = { ...registration, status: 'DRAFT' };
  let saved = false;
  let finishUpload: () => void = () => undefined;
  const uploadWait = new Promise<void>((resolve) => {
    finishUpload = resolve;
  });
  server.on('GET ' + registrationPath + '/documents', () => ({
    status: 200,
    body: saved
      ? [
          {
            documentId: companyId,
            fileName: 'license.pdf',
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            documentTypeName: 'Giấy chứng nhận đăng ký doanh nghiệp',
            isRequired: true,
          },
        ]
      : [],
  }));
  server.on('POST ' + registrationPath + '/documents/upload', async () => {
    await uploadWait;
    saved = true;
    uploadedCodes = [legalType.code];
    registration = { ...registration, version: 8 };
    return { status: 200, body: {} };
  });
  server.on('POST ' + registrationPath + '/submit', () => {
    registration = { ...registration, status: 'SUBMITTED', version: 9 };
    return { status: 200, body: {} };
  });
  const { user } = open('/business-registration/' + registrationId);
  const next = await screen.findByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' });
  expect(next).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Gửi xét duyệt' })).not.toBeInTheDocument();
  await user.upload(
    screen.getByLabelText('Tệp tài liệu'),
    new File(['%PDF evidence'], 'license.pdf', { type: 'application/pdf' }),
  );
  expect(screen.getByText(/Chưa tải lên/)).toBeInTheDocument();
  expect(next).toBeDisabled();
  expect(server.callsTo('POST ' + registrationPath + '/documents/upload')).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Tải tài liệu lên' }));
  expect(screen.getByRole('button', { name: 'Bước 3: Kiểm tra và gửi' })).toBeDisabled();
  expect(next).toBeDisabled();
  finishUpload();
  await waitFor(() => expect(next).toBeEnabled());
  expect(screen.getByText(/Đã tải lên/)).toBeInTheDocument();
  await user.click(next);
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Kiểm tra trước khi gửi' })).toHaveFocus(),
  );
  await user.click(await screen.findByRole('button', { name: 'Gửi xét duyệt' }));
  await screen.findByRole('heading', { name: 'Theo dõi kết quả xét duyệt' });
  expect(server.callsTo('POST ' + registrationPath + '/submit')[0]?.body).toEqual({ version: 8 });
  expect(screen.queryByLabelText('Tệp tài liệu')).not.toBeInTheDocument();
});

it('requires saving or cancelling edits before moving between dossier steps', async () => {
  registration = { ...registration, status: 'DRAFT' };
  const { user } = open('/business-registration/' + registrationId);
  await user.click(await screen.findByRole('button', { name: 'Bước 1: Thông tin doanh nghiệp' }));
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa thông tin' }));
  await user.type(screen.getByLabelText(/Tên hiển thị/), ' chưa lưu');
  expect(screen.getByRole('button', { name: 'Bước 2: Giấy tờ xác minh' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Bước 3: Kiểm tra và gửi' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Hủy chỉnh sửa' }));
  expect(screen.getByText(company.displayName, { selector: 'dd' })).toBeInTheDocument();
  expect(server.callsTo('PUT ' + registrationPath)).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Bước 2: Giấy tờ xác minh' }));
  expect(
    screen.getByRole('heading', { name: 'Giấy tờ xác minh doanh nghiệp' }),
  ).toBeInTheDocument();
});

it('opens a submitted dossier on its status overview and keeps its history collapsed', async () => {
  registration = { ...registration, status: 'SUBMITTED' };
  const { user } = open('/business-registration/' + registrationId);
  await screen.findByRole('heading', { name: 'Theo dõi kết quả xét duyệt' });
  expect(screen.queryByRole('heading', { name: 'Giấy tờ đã gửi' })).not.toBeInTheDocument();
  const history = screen.getByText('Lịch sử hồ sơ', { selector: 'summary' });
  expect(history.closest('details')).not.toHaveAttribute('open');
  await user.click(history);
  expect(history.closest('details')).toHaveAttribute('open');
});

it('requires every configured type, blocks direct step navigation and rechecks fresh rules before review', async () => {
  registration = { ...registration, status: 'DRAFT' };
  const extra = {
    ...legalType,
    documentTypeId: 'extra',
    code: 'EXTRA_REQUIRED',
    name: 'Giấy phép chuyên ngành',
  };
  let types = [legalType, extra];
  const codes = [legalType.code];
  server.on('GET ' + registrationPath, () => ({
    status: 200,
    body: { registration, company, documentChecklist: documentChecklist(codes, types) },
  }));
  server.on('GET ' + registrationPath + '/documents', () => ({
    status: 200,
    body: codes.map((code, index) => ({
      documentId: String(index),
      fileName: `proof-${index}.pdf`,
      documentType: code,
      documentTypeName: types.find((x) => x.code === code)?.name,
      isRequired: true,
    })),
  }));
  server.on('POST ' + registrationPath + '/documents/upload', () => {
    codes.push(extra.code);
    registration = { ...registration, version: 8 };
    return { status: 201, body: {} };
  });
  const { user } = open('/business-registration/' + registrationId);
  const next = await screen.findByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' });
  expect(next).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Bước 3: Kiểm tra và gửi' })).toBeDisabled();
  const checklist = screen.getByLabelText('Giấy tờ bắt buộc');
  expect(within(checklist).getByText(extra.name)).toBeInTheDocument();
  expect(within(checklist).getByText('Chưa tải')).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Loại giấy tờ'), extra.code);
  await user.upload(
    screen.getByLabelText('Tệp tài liệu'),
    new File(['%PDF-proof'], 'permit.pdf', { type: 'application/pdf' }),
  );
  expect(next).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Tải tài liệu lên' }));
  await waitFor(() => expect(next).toBeEnabled());
  // SA adds another requirement while this tab was already open.
  const newest = {
    ...extra,
    documentTypeId: 'third',
    code: 'THIRD_REQUIRED',
    name: 'Giấy xác nhận mới',
  };
  types = [...types, newest];
  await user.click(next);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' })).toBeDisabled(),
  );
  expect(await screen.findByText(newest.name)).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Kiểm tra trước khi gửi' })).not.toBeInTheDocument();
  expect(server.callsTo('POST ' + registrationPath + '/submit')).toHaveLength(0);
});

it('continues to review without files when SA has no required document types', async () => {
  registration = { ...registration, status: 'DRAFT' };
  server.on('GET ' + registrationPath, () => ({
    status: 200,
    body: { registration, company, documentChecklist: documentChecklist([], []) },
  }));
  const { user } = open('/business-registration/' + registrationId);
  const next = await screen.findByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' });
  expect(next).toBeEnabled();
  expect(screen.getByText(/Hiện không có loại giấy tờ bắt buộc/)).toBeInTheDocument();
  await user.click(next);
  expect(
    await screen.findByRole('heading', { name: 'Kiểm tra trước khi gửi' }),
  ).toBeInTheDocument();
});
