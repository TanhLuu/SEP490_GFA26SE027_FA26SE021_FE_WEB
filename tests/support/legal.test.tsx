import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { LegalDossierPanel } from '@/features/platform/components/LegalDossierPanel';
import type { AssociationLegalView } from '@/features/platform/model/legalVerification';
import { notificationTarget } from '@/features/notification/model/notifications';

const mocks = vi.hoisted(() => ({ upload: vi.fn(), submit: vi.fn(), remove: vi.fn() }));
vi.mock('@/features/platform/api/legalApi', async (original) => {
  const actual = await original<typeof import('@/features/platform/api/legalApi')>();
  return {
    ...actual,
    legalApi: {
      ...actual.legalApi,
      upload: mocks.upload,
      submit: mocks.submit,
      remove: mocks.remove,
    },
  };
});

beforeEach(() => vi.resetAllMocks());

function view(overrides: Partial<AssociationLegalView> = {}): AssociationLegalView {
  return {
    tenantId: 'tenant-a',
    tenantName: 'Hiệp hội A',
    tenantStatus: 'PENDING',
    verifiedAt: null,
    canPurchase: false,
    current: null,
    checklist: [
      {
        code: 'ESTABLISHMENT',
        name: 'Quyết định thành lập',
        description: null,
        required: true,
        uploaded: false,
      },
      { code: 'CHARTER', name: 'Điều lệ', description: null, required: false, uploaded: false },
    ],
    previous: [],
    submittedDocuments: [],
    ...overrides,
  };
}

function mount(data: AssociationLegalView, canWrite = true) {
  return render(
    <MemoryRouter>
      <LegalDossierPanel
        scope={{ kind: 'onboarding', registrationId: 'reg-a' }}
        view={data}
        reload={() => undefined}
        canWrite={canWrite}
      />
    </MemoryRouter>,
  );
}

test('WEB-LEGAL-001 [N] an unverified association sees its checklist and cannot buy yet', () => {
  mount(view());
  expect(screen.getByText('Chưa xác minh pháp lý')).toBeInTheDocument();
  expect(screen.getByText('Quyết định thành lập')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Tải tệp' })).toHaveLength(2);
  expect(screen.getByText('Hiệp hội chưa nộp giấy tờ nào.')).toBeInTheDocument();
});

test('WEB-LEGAL-002 [A] submit stays disabled while a required type is missing', () => {
  mount(
    view({
      current: {
        verification: {
          verificationId: 'v-a',
          tenantId: 'tenant-a',
          kind: 'INITIAL',
          status: 'DRAFT',
          requestedDocumentTypes: [],
          reason: null,
          dueAt: null,
          severity: null,
          suspendedByCase: false,
          decisionReason: null,
          submittedAt: null,
          decidedAt: null,
          createdAt: '2026-10-31T03:00:00Z',
          updatedAt: '2026-10-31T03:00:00Z',
          version: 2,
        },
        documents: [],
        history: [],
        overdue: false,
      },
    }),
  );
  expect(screen.getByRole('button', { name: 'Gửi hồ sơ' })).toBeDisabled();
  expect(screen.getByText(/Còn thiếu giấy tờ bắt buộc: Quyết định thành lập/)).toBeInTheDocument();
});

test('WEB-LEGAL-006 [B] the first dossier is sent with the association tax ID', async () => {
  const user = userEvent.setup();
  mocks.submit.mockResolvedValue(view());
  mount(
    view({
      checklist: [
        {
          code: 'ESTABLISHMENT',
          name: 'Quyết định thành lập',
          description: null,
          required: true,
          uploaded: true,
        },
      ],
      current: {
        verification: {
          verificationId: 'v-a',
          tenantId: 'tenant-a',
          kind: 'INITIAL',
          status: 'DRAFT',
          requestedDocumentTypes: [],
          reason: null,
          dueAt: null,
          severity: null,
          suspendedByCase: false,
          decisionReason: null,
          submittedAt: null,
          decidedAt: null,
          createdAt: '2026-10-31T03:00:00Z',
          updatedAt: '2026-10-31T03:00:00Z',
          version: 2,
        },
        documents: [
          {
            documentId: 'd-a',
            verificationId: 'v-a',
            documentTypeCode: 'ESTABLISHMENT',
            documentTypeName: 'Quyết định thành lập',
            required: true,
            fileName: 'quyet-dinh.pdf',
            contentType: 'application/pdf',
            size: 1024,
            uploadedAt: '2026-10-31T03:00:00Z',
            submitted: false,
          },
        ],
        history: [],
        overdue: false,
      },
    }),
  );
  const send = screen.getByRole('button', { name: 'Gửi hồ sơ' });
  expect(send).toBeDisabled();

  const taxId = screen.getByLabelText(/Mã số thuế của hiệp hội/);
  await user.type(taxId, '0101248142');
  expect(screen.getByText(/phải đúng chữ số kiểm tra/)).toBeInTheDocument();
  expect(send).toBeDisabled();

  await user.clear(taxId);
  await user.type(taxId, '0101248141');
  await user.click(send);
  await waitFor(() =>
    expect(mocks.submit).toHaveBeenCalledWith(
      { kind: 'onboarding', registrationId: 'reg-a' },
      expect.objectContaining({ verificationId: 'v-a', version: 2 }),
      '0101248141',
    ),
  );
});

test('WEB-LEGAL-003 [A] an uploaded file of the wrong format is refused before upload', async () => {
  mount(view());
  const user = userEvent.setup({ applyAccept: false });
  const [first] = screen.getAllByRole('button', { name: 'Tải tệp' });
  if (!first) throw new Error('Upload button missing');
  await user.click(first);
  await user.upload(
    screen.getByLabelText('Chọn tệp giấy tờ'),
    new File(['x'], 'ghi-chu.txt', { type: 'text/plain' }),
  );
  await waitFor(() => expect(screen.getByText(/Chỉ nhận PDF, PNG hoặc JPEG/)).toBeInTheDocument());
  expect(mocks.upload).not.toHaveBeenCalled();
});

test('WEB-LEGAL-007 [N] several files picked for one type are sent one after another', async () => {
  const dossier = { verificationId: 'v-a', version: 2, status: 'DRAFT' };
  mocks.upload
    .mockResolvedValueOnce(
      view({ current: { verification: dossier }, savedVerificationId: 'v-a' } as never),
    )
    .mockResolvedValueOnce(view());
  mount(view());
  const user = userEvent.setup();
  const [first] = screen.getAllByRole('button', { name: 'Tải tệp' });
  if (!first) throw new Error('Upload button missing');
  await user.click(first);
  await user.upload(screen.getByLabelText('Chọn tệp giấy tờ'), [
    new File(['%PDF-'], 'cccd-truoc.pdf', { type: 'application/pdf' }),
    new File(['%PDF-'], 'cccd-sau.pdf', { type: 'application/pdf' }),
  ]);
  await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(2));
  expect(mocks.upload.mock.calls.map((call) => [call[1], call[2]])).toEqual([
    [null, 'ESTABLISHMENT'],
    [dossier, 'ESTABLISHMENT'],
  ]);
});

test('WEB-LEGAL-004 [N] a verified association reads its documents without editing', () => {
  mount(
    view({
      verifiedAt: '2026-10-31T03:00:00Z',
      canPurchase: true,
      tenantStatus: 'ACTIVE',
      submittedDocuments: [
        {
          source: 'INITIAL',
          sourceId: 'v-a',
          sourceStatus: 'APPROVED',
          fileId: 'doc-a',
          documentTypeCode: 'ESTABLISHMENT',
          documentTypeName: 'Quyết định thành lập',
          fileName: 'qd.pdf',
          contentType: 'application/pdf',
          size: 2048,
          uploadedAt: '2026-10-30T03:00:00Z',
        },
      ],
    }),
    false,
  );
  expect(screen.getByText('Đã xác minh pháp lý')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tải tệp' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Xem hồ sơ' })).toBeInTheDocument();
});

test('WEB-LEGAL-005 [N] legal notifications open the right workspace', () => {
  const item = { objectType: 'ASSOCIATION_VERIFICATION', objectId: 'tenant/a' };
  expect(notificationTarget('/admin', item)).toBe('/admin/tenants/tenant%2Fa?tab=legal');
  expect(notificationTarget('/association', item)).toBe('/association/legal-documents');
  expect(notificationTarget('/account', item)).toBe('/association-registration');
});
