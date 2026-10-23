import { documentChecklist, legalType } from '../mocks/registrationDocuments';
import { screen, waitFor, within } from '@testing-library/react';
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
