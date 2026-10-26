import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { platformApi } from '@/features/platform/api/platformApi';
import { SupportCreateForm } from '@/features/platform/components/SupportCreateForm';
import { SupportConversation } from '@/features/platform/components/SupportConversation';
import type { SupportRequest } from '@/features/platform/model/contracts';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  apiDownload: vi.fn(),
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));
const tenant = '11111111-1111-4111-8111-111111111111';
beforeEach(() => {
  vi.restoreAllMocks();
  mock.request.mockReset();
});

function form(company = true) {
  vi.spyOn(platformApi, 'companySupportRecipients').mockResolvedValue([
    { tenantId: tenant, displayName: 'Hiệp hội A' },
  ]);
  const create = vi
    .spyOn(platformApi, company ? 'createCompanySupportRequest' : 'createSupportRequest')
    .mockResolvedValue({ supportRequestId: 'saved' } as SupportRequest);
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <SupportCreateForm
          owner={{ kind: company ? 'company' : 'tenant', id: 'owner' }}
          requestPath={() => '/saved'}
          onCreated={() => {}}
        />
      ),
    },
    { path: '/saved', element: <p>Đã gửi</p> },
  ]);
  render(<RouterProvider router={router} />);
  return create;
}
function fill() {
  fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: 'Cần hỗ trợ' } });
  fireEvent.change(screen.getByLabelText(/Mô tả/), { target: { value: 'Chi tiết vấn đề' } });
}

it('Business selects an association and submits only recipient, subject and description', async () => {
  const create = form();
  fireEvent.change(screen.getByLabelText(/Nơi nhận hỗ trợ/), { target: { value: 'association' } });
  await screen.findByRole('option', { name: 'Hiệp hội A' });
  fireEvent.change(screen.getByLabelText(/Hiệp hội liên quan/), { target: { value: tenant } });
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(create).toHaveBeenCalledOnce());
  expect(create.mock.calls[0]?.[1]).toEqual({
    subject: 'Cần hỗ trợ',
    description: 'Chi tiết vấn đề',
    recipientTenantId: tenant,
  });
});
it('switching back to BizConnect clears the association recipient', async () => {
  const create = form();
  fireEvent.change(screen.getByLabelText(/Nơi nhận hỗ trợ/), { target: { value: 'association' } });
  await screen.findByRole('option', { name: 'Hiệp hội A' });
  fireEvent.change(screen.getByLabelText(/Hiệp hội liên quan/), { target: { value: tenant } });
  fireEvent.change(screen.getByLabelText(/Nơi nhận hỗ trợ/), { target: { value: 'platform' } });
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(create).toHaveBeenCalledOnce());
  expect(create.mock.calls[0]?.[1]?.recipientTenantId).toBeNull();
});
it('AA sends directly to BizConnect without category or recipient choices', async () => {
  const create = form(false);
  fill();
  expect(screen.queryByLabelText(/Nơi nhận hỗ trợ/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Loại vấn đề/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(create).toHaveBeenCalledOnce());
  expect(create.mock.calls[0]?.[1]).toEqual({
    subject: 'Cần hỗ trợ',
    description: 'Chi tiết vấn đề',
    recipientTenantId: null,
  });
});

it.each([true, false])(
  'requester attaches images while creating (Business=%s)',
  async (company) => {
    const create = form(company);
    fill();
    const image = new File([new Uint8Array(12)], 'evidence.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/Hình ảnh đính kèm/), { target: { files: [image] } });
    expect(screen.getByText('evidence.png')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create.mock.calls[0]?.[3]).toEqual([image]);
  },
);

it('rejects documents, oversized images and a fourth image; selected images can be removed', async () => {
  form();
  const input = screen.getByLabelText(/Hình ảnh đính kèm/);
  fireEvent.change(input, {
    target: { files: [new File(['%PDF-1.7'], 'document.pdf', { type: 'application/pdf' })] },
  });
  expect(screen.getByText('Chỉ chấp nhận ảnh PNG, JPG/JPEG hoặc WebP.')).toBeInTheDocument();
  fireEvent.change(input, {
    target: { files: [new File([new Uint8Array(2097153)], 'large.png', { type: 'image/png' })] },
  });
  expect(screen.getByText('Mỗi ảnh phải có nội dung và không quá 2 MB.')).toBeInTheDocument();
  const images = Array.from(
    { length: 4 },
    (_, i) => new File([new Uint8Array(12)], `image${i}.png`, { type: 'image/png' }),
  );
  fireEvent.change(input, { target: { files: images } });
  expect(screen.getByText('Mỗi lần gửi tối đa 3 ảnh.')).toBeInTheDocument();
  fireEvent.change(input, { target: { files: images.slice(0, 1) } });
  fireEvent.click(screen.getByRole('button', { name: 'Bỏ ảnh image0.png' }));
  expect(screen.queryByText('image0.png')).not.toBeInTheDocument();
});

it('sends one multipart creation request with the images and selected recipient', async () => {
  mock.request.mockResolvedValue({ supportRequestId: 'saved' });
  await platformApi.createCompanySupportRequest(
    'company',
    { subject: 'Question', description: 'Details', recipientTenantId: tenant },
    undefined,
    [new File([new Uint8Array(12)], 'evidence.png', { type: 'image/png' })],
  );
  expect(mock.request).toHaveBeenCalledOnce();
  const [path, options] = mock.request.mock.calls[0] ?? [];
  expect(path).toBe('/platform-tenant/api/companies/company/support-requests/with-files');
  expect(options.body).toBeInstanceOf(FormData);
  expect(options.body.get('subject')).toBe('Question');
  expect(options.body.get('recipientTenantId')).toBe(tenant);
  expect(options.body.getAll('files')).toHaveLength(1);
  expect(options.body.get('files').type).toBe('image/png');
  expect(options.replayOnUnauthorized).toBe(false);
});

const ticket = {
  supportRequestId: 'request',
  tenantId: null,
  requesterAccountId: 'account',
  requesterCompanyId: 'company',
  recipientTenantId: tenant,
  subject: 'Question',
  description: 'Details',
  status: 'OPEN',
  createdAt: '2026-10-26T00:00:00Z',
  resolvedAt: null,
  version: 1,
  resolutionText: null,
} satisfies SupportRequest;
function Conversation({
  sender = false,
  resolved = false,
}: {
  sender?: boolean;
  resolved?: boolean;
}) {
  const [data, setData] = useState<SupportRequest>({
    ...ticket,
    status: resolved ? 'RESOLVED' : 'OPEN',
  });
  return (
    <SupportConversation
      data={data}
      companyId={sender ? 'company' : undefined}
      inboxTenantId={sender ? undefined : tenant}
      onChange={setData}
      onRefresh={() => {}}
    />
  );
}
it('AA answers first, then resolves without an acceptance or request-info step', async () => {
  mock.request.mockImplementation((path: string, options?: { method?: string }) =>
    Promise.resolve(
      options?.method === 'POST'
        ? { ...ticket, status: path.endsWith('/resolve') ? 'RESOLVED' : 'IN_PROGRESS', version: 2 }
        : { items: [], total: 0, page: 1, pageSize: 20 },
    ),
  );
  render(<Conversation />);
  expect(screen.queryByRole('button', { name: /Tiếp nhận/ })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Nội dung phản hồi hoặc kết quả xử lý'), {
    target: { value: 'Đang kiểm tra' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi phản hồi' }));
  await screen.findByRole('button', { name: 'Đánh dấu đã giải quyết' });
  fireEvent.change(screen.getByLabelText('Nội dung phản hồi hoặc kết quả xử lý'), {
    target: { value: 'Đã sửa xong' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã giải quyết' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Gửi phản hồi' })).not.toBeInTheDocument(),
  );
  expect(mock.request.mock.calls.some(([path]) => String(path).endsWith('/resolve'))).toBe(true);
});
it('Business reopens a resolved request without confirmation or a deadline', async () => {
  mock.request.mockImplementation((_: string, options?: { method?: string }) =>
    Promise.resolve(
      options?.method === 'POST'
        ? { ...ticket, status: 'IN_PROGRESS', version: 2 }
        : { items: [], total: 0, page: 1, pageSize: 20 },
    ),
  );
  render(<Conversation sender resolved />);
  expect(screen.queryByRole('button', { name: 'Đã giải quyết được' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Vấn đề vẫn còn'), {
    target: { value: 'Vẫn cần kiểm tra' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Vẫn cần hỗ trợ' }));
  await screen.findByRole('button', { name: 'Gửi phản hồi' });
  expect(mock.request.mock.calls.some(([path]) => String(path).endsWith('/reopen'))).toBe(true);
});
