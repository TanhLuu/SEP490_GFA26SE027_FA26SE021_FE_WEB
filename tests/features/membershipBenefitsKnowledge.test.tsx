import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      role: 'ASSOCIATION_ADMIN',
      scopeType: 'TENANT',
      scopeId: 'tenant',
    },
  }),
}));
vi.mock('@/features/tenant', () => ({ useTenantId: () => 'tenant' }));
import { KnowledgeDocumentsPage } from '@/features/aiAssistant/pages/KnowledgeDocumentsPage';
import { MembershipPackageEditorDialog } from '@/features/membership/components/MembershipPackageEditorDialog';
import { MembershipBenefitUsage } from '@/features/membership/components/MembershipBenefitUsage';
import { PackagesPanel } from '@/features/membership/pages/PackagesPanel';
import {
  PACKAGE_ALLOWANCE_FIELDS,
  type AllowanceField,
} from '@/features/membership/model/packageAllowances';
const allowanceFields: AllowanceField[] = PACKAGE_ALLOWANCE_FIELDS.map((fieldName) => ({
  fieldName,
  name: fieldName === 'connectionRequestsPerMonth' ? 'Tên quyền lợi từ API' : fieldName,
  description: 'Mô tả từ API',
  unit: 'đơn vị động',
  hint: '0: tắt; để trống: mặc định theo gói.',
}));
beforeEach(() => {
  mock.request.mockReset();
});
it('uploads with only a title and a file, loads limits from API and retains the form after failure', async () => {
  const user = userEvent.setup();
  let fail = true;
  mock.request.mockImplementation(
    async (path: string, options?: { method?: string; body?: unknown }) => {
      if (options?.method === 'POST') {
        if (fail) throw new Error('failed');
        return { documentId: 'document' };
      }
      if (path.endsWith('/limits'))
        return { maxFileBytes: 4096, maxDocumentsPerTenant: 3, allowedFileTypes: ['.txt'] };
      if (path.endsWith('/ai-policy'))
        return {
          disclaimer: 'Thông báo từ DB',
          noEvidenceMessage: 'No evidence',
          inherited: true,
          version: null,
        };
      return [];
    },
  );
  render(<KnowledgeDocumentsPage />);
  await user.click(await screen.findByRole('button', { name: 'Tải tài liệu lên' }));
  expect(screen.queryByLabelText('Loại tài liệu')).not.toBeInTheDocument();
  await user.upload(
    screen.getByLabelText('File tài liệu'),
    new File(['evidence'], 'guide.txt', { type: 'text/plain' }),
  );
  await user.clear(screen.getByLabelText('Tên tài liệu 1'));
  await user.type(screen.getByLabelText('Tên tài liệu 1'), 'Quy chế hiệp hội');
  expect((screen.getByLabelText('File tài liệu') as HTMLInputElement).files).toHaveLength(1);
  const form = screen.getByLabelText('File tài liệu').closest('form');
  if (!form) throw new Error('Upload form missing');
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mock.request.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(true),
  );
  expect(screen.getByLabelText('Tên tài liệu 1')).toHaveValue('Quy chế hiệp hội');
  const call = mock.request.mock.calls.find(([, options]) => options?.method === 'POST');
  expect(call?.[1].body).toBeInstanceOf(FormData);
  expect([...(call?.[1].body as FormData).keys()].sort()).toEqual(['file', 'title']);
  expect(call?.[1].query).toEqual({ tenantId: 'tenant' });
  fail = false;
});
it('shows the API page budget and offers only replacement once the document limit is used', async () => {
  mock.request.mockImplementation(async (path: string) => {
    if (path.endsWith('/limits'))
      return {
        maxFileBytes: 10485760,
        maxDocumentsPerTenant: 1,
        allowedFileTypes: ['.txt', '.docx'],
        maxPages: 15,
      };
    if (path.endsWith('/knowledge-documents'))
      return [
        {
          documentId: 'document',
          tenantId: 'tenant',
          title: 'Quy chế',
          originalFileName: 'quy-che.docx',
          status: 'ACTIVE',
          characterCount: 12000,
          pageCount: 4,
          sourceVersion: 1,
          version: 1,
        },
      ];
    if (path.endsWith('/ai-policy'))
      return { disclaimer: 'd', noEvidenceMessage: 'n', inherited: true, version: null };
    return [];
  });
  render(<KnowledgeDocumentsPage />);
  expect(await screen.findByText(/tối đa 15 trang/)).toBeVisible();
  expect(screen.getByText(/.txt, .docx/)).toBeVisible();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Tải tài liệu lên' })).toBeDisabled(),
  );
  expect(screen.getByText(/Đã đạt số tài liệu tối đa/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Thay thế' })).toBeEnabled();
});
it('uses dynamic benefit names and preserves new limit across parent rerender', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  const props = {
    open: true,
    onClose: vi.fn(),
    editing: {
      name: 'Gói thử',
      code: 'TEST',
      price: 1200000,
      billingCycle: 'YEARLY',
      connectionRequestsPerMonth: 5,
    },
    definitions: allowanceFields,
    onSave: save,
  };
  const view = render(<MembershipPackageEditorDialog {...props} />);
  await user.clear(screen.getByLabelText('Hạn mức Tên quyền lợi từ API'));
  await user.type(screen.getByLabelText('Hạn mức Tên quyền lợi từ API'), '7');
  view.rerender(
    <MembershipPackageEditorDialog
      {...props}
      definitions={allowanceFields.map((field) => ({ ...field }))}
    />,
  );
  expect(screen.getByLabelText('Hạn mức Tên quyền lợi từ API')).toHaveValue(7);
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      connectionRequestsPerMonth: 7,
      aiQuestionsPerMonth: null,
      meetingRequestsPerMonth: null,
      maxOpenBusinessNeeds: null,
    }),
  );
});
it('preserves explicit zero and null package allowances on edit', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  render(
    <MembershipPackageEditorDialog
      open
      onClose={() => {}}
      definitions={allowanceFields}
      editing={{
        name: 'Gói thử',
        code: 'TEST',
        price: 1200000,
        billingCycle: 'YEARLY',
        connectionRequestsPerMonth: 0,
        aiQuestionsPerMonth: null,
        meetingRequestsPerMonth: 5,
        maxOpenBusinessNeeds: null,
      }}
      onSave={save}
    />,
  );
  expect(screen.getByLabelText('Hạn mức Tên quyền lợi từ API')).toHaveValue(0);
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      connectionRequestsPerMonth: 0,
      aiQuestionsPerMonth: null,
      meetingRequestsPerMonth: 5,
      maxOpenBusinessNeeds: null,
    }),
  );
});
it('creates a package with the current API fields and never calls the retired catalog', async () => {
  const user = userEvent.setup();
  mock.request.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (path.endsWith('/membership-allowance-fields')) return allowanceFields;
    if (path.endsWith('/ai-question-limit')) return { maxQuestionsPerMemberMonth: 3 };
    if (options?.method === 'POST') return { packageId: 'new-package' };
    if (path.endsWith('/membership-packages')) return { items: [], total: 0 };
    throw new Error(`Unexpected path: ${path}`);
  });
  render(<PackagesPanel />);
  const create = await screen.findByRole('button', { name: /Thêm gói hội viên/ });
  await waitFor(() => expect(create).toBeEnabled());
  await user.click(create);
  await user.type(screen.getByLabelText(/Tên gói hội viên/), 'Gói kiểm tra');
  await user.type(screen.getByLabelText(/Phí hội viên mỗi kỳ/), '2000');
  await user.type(screen.getByLabelText('Hạn mức Tên quyền lợi từ API'), '0');
  await user.click(screen.getByRole('button', { name: 'Tạo gói hội viên' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(true),
  );
  const payload = mock.request.mock.calls.find(([, options]) => options?.method === 'POST')?.[1]
    .body;
  expect(payload).toEqual(
    expect.objectContaining({
      price: 2000,
      billingCycle: 'YEARLY',
      connectionRequestsPerMonth: 0,
      meetingRequestsPerMonth: null,
      maxOpenBusinessNeeds: null,
      aiQuestionsPerMonth: null,
    }),
  );
  expect(payload).not.toHaveProperty('benefitLimits');
  expect(
    mock.request.mock.calls.some(([path]) => path.includes('membership-benefit-definitions')),
  ).toBe(false);
});
it('rejects AI allowances above the association ceiling including a disabled SaaS allowance', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  render(
    <MembershipPackageEditorDialog
      open
      editing={{ name: 'Gói', code: 'GOI', price: 2000 }}
      definitions={allowanceFields}
      aiQuestionLimit={0}
      onClose={() => {}}
      onSave={save}
    />,
  );
  await user.type(screen.getByLabelText('Hạn mức aiQuestionsPerMonth'), '1');
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(screen.getByText(/không được vượt 0 câu hỏi/)).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});
it('fetches usage in the correct owner scope and displays API name and unit', async () => {
  mock.request.mockResolvedValue({
    benefits: [
      {
        code: 'CUSTOM',
        name: 'Hạn mức động',
        unit: 'đơn vị API',
        used: 4,
        limit: 8,
        included: true,
        periodEnd: null,
      },
    ],
  });
  render(<MembershipBenefitUsage companyId="company" tenantId="tenant" />);
  expect(await screen.findByText('Đã dùng 4 / 8 đơn vị API')).toBeInTheDocument();
  expect(mock.request.mock.calls[0]?.[0]).toBe(
    '/company-membership/api/companies/company/tenants/tenant/membership-benefits',
  );
});
