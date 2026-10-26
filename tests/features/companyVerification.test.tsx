import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { registerAuthBridge } from '@/core/api';
import { CompanyPage } from '@/features/company/pages/CompanyPage';
import {
  VerificationCaseReview,
  VerificationQueue,
} from '@/features/company/components/VerificationAdmin';
import { installIamServer } from '../mocks/iamServer';

const company = '55555555-5555-4555-8555-555555555555';
const caseId = '88888888-8888-4888-8888-888888888888';
const api = `/company-membership/api/companies/${company}`;
const admin = '/company-membership/api/admin/verification-cases';

vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({
    account: { displayName: 'Chủ doanh nghiệp', email: 'owner@example.test' },
    accessContext: {
      status: 'resolved',
      scopeType: 'COMPANY',
      scopeId: '55555555-5555-4555-8555-555555555555',
      role: 'BUSINESS_OWNER',
    },
  }),
}));

const profile = {
  company: {
    companyId: company,
    legalName: 'Công ty Cũ',
    taxId: '0123456789',
    displayName: 'Tên Cũ',
    email: 'cu@example.test',
    phone: '0901234567',
    address: 'Địa chỉ trụ sở cũ',
    foundedDate: '2015-05-01',
    description: 'Giới thiệu doanh nghiệp',
    status: 'ACTIVE',
    verifiedAt: '2026-01-01T00:00:00Z',
    version: 4,
  },
  industries: [],
};

const caseView = (item: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  case: {
    caseId,
    companyId: company,
    reason: 'Đổi tên hiển thị theo thương hiệu mới',
    requestedDocumentTypes: [],
    createdAt: '2026-10-26T01:00:00Z',
    updatedAt: '2026-10-26T01:00:00Z',
    version: 0,
    ...item,
  },
  current: profile.company,
  overdue: false,
  documents: [],
  history: [],
  requestedDocuments: [],
  uploadableDocuments: [{ code: 'BUSINESS_REGISTRATION_CERTIFICATE', name: 'Giấy chứng nhận' }],
  ...extra,
});

beforeEach(() => {
  registerAuthBridge({
    getAccessToken: () => 'synthetic-verification-test',
    refreshAccessToken: async () => null,
    onAuthenticationLost: () => {},
  });
});

function renderOwner() {
  return render(
    <MemoryRouter initialEntries={['/business/company?section=verification']}>
      <CompanyPage />
    </MemoryRouter>,
  );
}

it('owner attaches evidence in the request form and sends it for approval in one step', async () => {
  let cases: unknown[] = [];
  const draft = (version: number, documents: unknown[] = []) =>
    caseView(
      {
        kind: 'CHANGE_REQUEST',
        status: 'AWAITING_OWNER',
        proposedLegalName: 'Công ty Mới',
        version,
      },
      { documents },
    );
  const server = installIamServer({
    [`GET ${api}`]: () => ({ status: 200, body: profile }),
    [`GET ${api}/verification-cases`]: () => ({ status: 200, body: cases }),
    [`GET ${api}/profile-changes`]: () => ({ status: 200, body: [] }),
    [`GET ${api}/change-requests/document-types`]: () => ({
      status: 200,
      body: [{ code: 'BUSINESS_REGISTRATION_CERTIFICATE', name: 'Giấy chứng nhận ĐKDN' }],
    }),
    [`POST ${api}/change-requests`]: () => {
      cases = [draft(0)];
      return { status: 201, body: cases[0] };
    },
    [`POST ${api}/verification-cases/${caseId}/documents/upload`]: () => {
      cases = [draft(1, [{ documentId: 'doc-1', fileName: 'gcn.pdf' }])];
      return { status: 201, body: { documentId: 'doc-1' } };
    },
    [`GET ${api}/verification-cases/${caseId}`]: () => ({ status: 200, body: cases[0] }),
    [`POST ${api}/verification-cases/${caseId}/submit`]: () => {
      cases = [
        caseView({
          kind: 'CHANGE_REQUEST',
          status: 'SUBMITTED',
          proposedLegalName: 'Công ty Mới',
          version: 2,
        }),
      ];
      return { status: 200, body: cases[0] };
    },
  });
  const user = userEvent.setup();
  renderOwner();
  await user.click(await screen.findByRole('button', { name: 'Yêu cầu thay đổi thông tin' }));
  const dialog = await screen.findByRole('dialog');
  const name = within(dialog).getByLabelText('Tên pháp lý');
  await user.clear(name);
  await user.type(name, 'Công ty Mới');
  await user.type(within(dialog).getByLabelText(/Lý do thay đổi/), 'Đổi tên theo giấy phép mới');

  // A legal change cannot be sent without evidence.
  await user.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));
  expect(await within(dialog).findByText(/cần đính kèm giấy chứng nhận/)).toBeInTheDocument();
  expect(server.callsTo(`POST ${api}/change-requests`)).toHaveLength(0);

  await within(dialog).findByText('Chọn tệp đính kèm');
  const input = dialog.querySelector('input[type="file"]') as HTMLInputElement;
  await user.upload(input, new File(['%PDF-1.4'], 'gcn.pdf', { type: 'application/pdf' }));
  expect(within(dialog).getByText('gcn.pdf')).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));

  await waitFor(() =>
    expect(server.callsTo(`POST ${api}/verification-cases/${caseId}/submit`)[0]?.body).toEqual({
      version: 1,
    }),
  );
  // Unchanged values are not sent: nothing else is proposed to the platform.
  expect(server.callsTo(`POST ${api}/change-requests`)[0]?.body).toEqual({
    reason: 'Đổi tên theo giấy phép mới',
    legalName: 'Công ty Mới',
  });
  expect(server.callsTo(`POST ${api}/verification-cases/${caseId}/documents/upload`)).toHaveLength(
    1,
  );
  expect(await screen.findByText(/Đã gửi yêu cầu/)).toBeInTheDocument();
  // The current values stay on the page until the platform approves.
  expect(screen.getAllByText('Công ty Cũ').length).toBeGreaterThan(0);
});

it('owner sees the reverification notice with its due date and requested documents', async () => {
  installIamServer({
    [`GET ${api}`]: () => ({ status: 200, body: profile }),
    [`GET ${api}/verification-cases`]: () => ({
      status: 200,
      body: [
        caseView(
          {
            kind: 'REVERIFICATION',
            status: 'AWAITING_OWNER',
            severity: 'NOTICE',
            reason: 'Giấy phép kinh doanh có dấu hiệu hết hạn',
            decisionReason: 'Giấy phép kinh doanh có dấu hiệu hết hạn',
            dueAt: '2026-11-09T03:00:00Z',
            requestedDocumentTypes: ['BUSINESS_REGISTRATION_CERTIFICATE'],
          },
          {
            requestedDocuments: [
              { code: 'BUSINESS_REGISTRATION_CERTIFICATE', name: 'Giấy chứng nhận đăng ký' },
            ],
          },
        ),
      ],
    }),
    [`GET ${api}/profile-changes`]: () => ({ status: 200, body: [] }),
  });
  renderOwner();
  expect(await screen.findByText(/yêu cầu nộp lại giấy tờ trước/)).toBeInTheDocument();
  expect(screen.getByText('Giấy chứng nhận đăng ký')).toBeInTheDocument();
  // A reverification is the platform's: the owner cannot cancel it.
  expect(screen.queryByRole('button', { name: 'Hủy yêu cầu' })).not.toBeInTheDocument();
});

it('platform reviews old against new values and approves with the case version', async () => {
  const server = installIamServer({
    [`GET ${admin}/${caseId}`]: () => ({
      status: 200,
      body: caseView({
        kind: 'CHANGE_REQUEST',
        status: 'UNDER_REVIEW',
        proposedDisplayName: 'Tên Mới',
        version: 2,
      }),
    }),
    [`POST ${admin}/${caseId}/approve`]: () => ({
      status: 200,
      body: caseView({
        kind: 'CHANGE_REQUEST',
        status: 'APPROVED',
        proposedDisplayName: 'Tên Mới',
        version: 3,
      }),
    }),
  });
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <VerificationCaseReview caseId={caseId} />
    </MemoryRouter>,
  );
  const row = (await screen.findByText('Tên hiển thị')).closest('tr');
  expect(row).not.toBeNull();
  expect(within(row as HTMLElement).getByText('Tên Cũ')).toBeInTheDocument();
  expect(within(row as HTMLElement).getByText('Tên Mới')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Duyệt' }));
  await user.click(screen.getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() =>
    expect(server.callsTo(`POST ${admin}/${caseId}/approve`)[0]?.body).toEqual({
      reason: null,
      version: 2,
    }),
  );
});

it('platform cannot reject without telling the company why', async () => {
  const server = installIamServer({
    [`GET ${admin}/${caseId}`]: () => ({
      status: 200,
      body: caseView({
        kind: 'REVERIFICATION',
        status: 'SUBMITTED',
        severity: 'NOTICE',
        dueAt: '2026-11-09T03:00:00Z',
      }),
    }),
  });
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <VerificationCaseReview caseId={caseId} />
    </MemoryRouter>,
  );
  await user.click(await screen.findByRole('button', { name: 'Từ chối' }));
  await user.click(screen.getByRole('button', { name: 'Xác nhận' }));
  expect(await screen.findByText(/Cần nhập nội dung/)).toBeInTheDocument();
  expect(server.callsTo(`POST ${admin}/${caseId}/reject`)).toHaveLength(0);
  // Rejecting a reverification offers suspension of the company.
  expect(screen.getByLabelText('Đình chỉ hoạt động doanh nghiệp')).toBeInTheDocument();
});

it('platform queue shows only cases waiting for a decision and what each company asks to change', async () => {
  const server = installIamServer({
    [`GET ${admin}`]: () => ({
      status: 200,
      body: {
        items: [
          {
            caseId,
            companyId: company,
            companyDisplayName: 'Tên Cũ',
            companyLegalName: 'Công ty Cũ',
            kind: 'CHANGE_REQUEST',
            status: 'SUBMITTED',
            overdue: false,
            submittedAt: '2026-10-26T01:00:00Z',
            updatedAt: '2026-10-26T01:00:00Z',
            proposedFields: ['legalName', 'email'],
          },
        ],
        page: 1,
        pageSize: 20,
        total: 1,
      },
    }),
  });
  render(
    <MemoryRouter>
      <VerificationQueue />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Đổi: Tên pháp lý, Email doanh nghiệp')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xem & duyệt' })).toBeInTheDocument();
  expect(server.callsTo(`GET ${admin}`)[0]?.query.get('review')).toBe('true');
});

it('closes the case and reports the result on the queue after the platform rejects it', async () => {
  let status = 'SUBMITTED';
  const server = installIamServer({
    [`GET ${admin}`]: () => ({
      status: 200,
      body: {
        items:
          status === 'SUBMITTED'
            ? [
                {
                  caseId,
                  companyId: company,
                  companyDisplayName: 'Tên Cũ',
                  companyLegalName: 'Công ty Cũ',
                  kind: 'CHANGE_REQUEST',
                  status,
                  submittedAt: '2026-10-26T01:00:00Z',
                  updatedAt: '2026-10-26T01:00:00Z',
                  proposedFields: ['email'],
                },
              ]
            : [],
        page: 1,
        pageSize: 20,
        total: status === 'SUBMITTED' ? 1 : 0,
      },
    }),
    [`GET ${admin}/${caseId}`]: () => ({
      status: 200,
      body: caseView({ kind: 'CHANGE_REQUEST', status, proposedEmail: 'moi@example.test' }),
    }),
    [`POST ${admin}/${caseId}/reject`]: () => {
      status = 'REJECTED';
      return { status: 200, body: caseView({ kind: 'CHANGE_REQUEST', status }) };
    },
  });
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <VerificationQueue />
    </MemoryRouter>,
  );
  await user.click(await screen.findByRole('button', { name: 'Xem & duyệt' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(await within(dialog).findByRole('button', { name: 'Từ chối' }));
  await user.type(
    within(dialog).getByLabelText(/Nội dung gửi doanh nghiệp/),
    'Email không thuộc doanh nghiệp',
  );
  await user.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await screen.findByText(/Đã từ chối hồ sơ của Tên Cũ/)).toBeInTheDocument();
  expect(server.callsTo(`POST ${admin}/${caseId}/reject`)[0]?.body).toEqual({
    reason: 'Email không thuộc doanh nghiệp',
    version: 0,
  });
});
