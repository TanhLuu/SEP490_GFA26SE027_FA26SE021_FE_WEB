import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { SupportRequestList } from '@/features/platform/components/SupportWorkspace';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { registerAuthBridge } from '@/core/api';
import { SupportConversation } from '@/features/platform/components/SupportConversation';
import type { SupportRequest } from '@/features/platform/model/contracts';
import { notificationTarget } from '@/features/notification/model/notifications';
import { installIamServer } from '../mocks/iamServer';

const ticketId = '11111111-1111-4111-8111-111111111111';
const tenant = '22222222-2222-4222-8222-222222222222';
const adminBase = `/platform-tenant/api/admin/support-requests/${ticketId}`;
const aaBase = `/platform-tenant/api/tenants/${tenant}/support-requests/${ticketId}`;
const initial: SupportRequest = {
  supportRequestId: ticketId,
  tenantId: tenant,
  requesterAccountId: ticketId,
  subject: 'Không mở được chức năng',
  category: 'TECHNICAL',
  description: 'Chi tiết',
  status: 'IN_PROGRESS',
  createdAt: '2026-10-15T00:00:00Z',
  resolvedAt: null,
  accessGrants: [],
  version: 3,
  resolutionText: null,
  autoCloseAt: null,
  closedAt: null,
  closureReason: null,
  reminderSentAt: null,
};
let server: ReturnType<typeof installIamServer>;
const company = '33333333-3333-4333-8333-333333333333';
const businessBase = `/platform-tenant/api/companies/${company}/support-requests/${ticketId}`;
function Harness({
  aa = false,
  business = false,
  status = initial.status,
}: {
  aa?: boolean;
  business?: boolean;
  status?: SupportRequest['status'];
}) {
  const [data, setData] = useState<SupportRequest>({
    ...initial,
    status,
    ...(status === 'RESOLVED'
      ? {
          resolutionText: 'Đã xử lý cấu hình',
          resolvedAt: '2026-10-15T00:00:00Z',
          autoCloseAt: '2099-10-22T00:00:00Z',
        }
      : {}),
  });
  return (
    <SupportConversation
      data={data}
      tenantId={aa ? tenant : undefined}
      companyId={business ? company : undefined}
      onChange={setData}
      onRefresh={() => {}}
    />
  );
}
beforeEach(() => {
  registerAuthBridge({
    getAccessToken: () => 'synthetic',
    refreshAccessToken: async () => 'synthetic',
    onAuthenticationLost: () => {},
  });
  server = installIamServer({
    [`GET ${adminBase}/messages`]: () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }),
    [`GET ${aaBase}/messages`]: () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }),
    [`GET ${businessBase}/messages`]: () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }),
  });
});

describe('Business owner support channel', () => {
  it('the business confirms on its own company path and is named as the requester', async () => {
    server.on(`POST ${businessBase}/confirm`, () => ({
      status: 200,
      body: {
        ...initial,
        tenantId: null,
        requesterCompanyId: company,
        status: 'CLOSED',
        closureReason: 'BUSINESS_CONFIRMED',
        version: 4,
      },
    }));
    const user = userEvent.setup();
    render(<Harness business status="RESOLVED" />);
    await user.click(screen.getByRole('button', { name: 'Đã giải quyết được' }));
    expect(
      await screen.findByText('Doanh nghiệp đã xác nhận vấn đề được giải quyết.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${businessBase}/confirm`)).toHaveLength(1);
    expect(server.callsTo(`POST ${aaBase}/confirm`)).toHaveLength(0);
  });
});

describe('Support AA–SA conversation', () => {
  it('requires a written result before SA can resolve and removes the old access-grant/close controls', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText('Nội dung gửi'), 'resolve');
    await user.click(screen.getByRole('button', { name: 'Gửi kết quả và đánh dấu đã giải quyết' }));
    expect(
      await screen.findByText('Vui lòng nhập nội dung phản hồi hoặc kết quả xử lý.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${adminBase}/resolve`)).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Cấp quyền' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đóng yêu cầu' })).not.toBeInTheDocument();
  });
  it('sends the result with optimistic version and a stable idempotency key then shows AA confirmation deadline', async () => {
    server.on(`POST ${adminBase}/resolve`, () => ({
      status: 200,
      body: {
        ...initial,
        status: 'RESOLVED',
        version: 4,
        resolutionText: 'Đã khắc phục cấu hình',
        autoCloseAt: '2099-10-22T00:00:00Z',
      },
    }));
    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText('Nội dung gửi'), 'resolve');
    await user.type(screen.getByLabelText('Kết quả xử lý'), 'Đã khắc phục cấu hình');
    await user.click(screen.getByRole('button', { name: 'Gửi kết quả và đánh dấu đã giải quyết' }));
    expect(await screen.findByText('Đã khắc phục cấu hình')).toBeInTheDocument();
    expect(server.callsTo(`POST ${adminBase}/resolve`)[0]?.body).toMatchObject({
      body: 'Đã khắc phục cấu hình',
      version: 3,
      clientRequestId: expect.any(String),
    });
    expect(screen.queryByLabelText('Nội dung phản hồi')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Hệ thống tự đóng nếu không có phản hồi trong 7 ngày/),
    ).toBeInTheDocument();
  });
  it('AA can confirm without typing another message', async () => {
    server.on(`POST ${aaBase}/confirm`, () => ({
      status: 200,
      body: { ...initial, status: 'CLOSED', closureReason: 'AA_CONFIRMED', version: 4 },
    }));
    const user = userEvent.setup();
    render(<Harness aa status="RESOLVED" />);
    await user.click(screen.getByRole('button', { name: 'Đã giải quyết được' }));
    expect(
      await screen.findByText('Hiệp hội đã xác nhận vấn đề được giải quyết.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${aaBase}/confirm`)[0]?.body).toEqual({
      version: 3,
      clientRequestId: expect.any(String),
    });
  });
  it('AA must explain the remaining issue before reopening', async () => {
    server.on(`POST ${aaBase}/reopen`, () => ({ status: 200, body: { ...initial, version: 4 } }));
    const user = userEvent.setup();
    render(<Harness aa status="RESOLVED" />);
    await user.type(screen.getByLabelText('Vấn đề vẫn còn'), 'Tôi vẫn gặp lỗi khi mở trang');
    await user.click(screen.getByRole('button', { name: 'Vẫn còn vấn đề' }));
    await waitFor(() => expect(server.callsTo(`POST ${aaBase}/reopen`)).toHaveLength(1));
    expect(server.callsTo(`POST ${aaBase}/reopen`)[0]?.body).toMatchObject({
      body: 'Tôi vẫn gặp lỗi khi mở trang',
      version: 3,
    });
    await waitFor(() => expect(screen.queryByText(/Hệ thống tự đóng nếu/)).not.toBeInTheDocument());
  });
  it('does not turn an uncertain AA confirmation into a new reopen request on retry', async () => {
    server.on(`POST ${aaBase}/confirm`, () => ({ status: 503, body: { code: 'UNAVAILABLE' } }));
    const user = userEvent.setup();
    render(<Harness aa status="RESOLVED" />);
    await user.click(screen.getByRole('button', { name: 'Đã giải quyết được' }));
    await screen.findByText(/Chưa xác nhận được phản hồi đã gửi/);
    server.on(`POST ${aaBase}/confirm`, () => ({
      status: 200,
      body: { ...initial, status: 'CLOSED', version: 4, closureReason: 'AA_CONFIRMED' },
    }));
    await user.click(screen.getByRole('button', { name: 'Kiểm tra và gửi lại' }));
    await screen.findByText('Hiệp hội đã xác nhận vấn đề được giải quyết.');
    const calls = server.callsTo(`POST ${aaBase}/confirm`);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toEqual(calls[1]?.body);
    expect(server.callsTo(`POST ${aaBase}/reopen`)).toHaveLength(0);
  });
  it('rejects unsupported attachment types before uploading', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<Harness />);
    await user.upload(
      screen.getByLabelText(/Ảnh đính kèm/),
      new File(['script'], 'payload.svg', { type: 'image/svg+xml' }),
    );
    expect(
      await screen.findByText('Chọn ảnh PNG, JPEG hoặc WebP không quá 2 MB.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${adminBase}/attachments`)).toHaveLength(0);
  });
  it('support notifications lead to the appropriate role workspace', () => {
    expect(
      notificationTarget('/admin', { objectType: 'SUPPORT_REQUEST', objectId: ticketId }),
    ).toBe(`/admin/support-requests/${ticketId}`);
    expect(
      notificationTarget('/association', { objectType: 'SUPPORT_REQUEST', objectId: ticketId }),
    ).toBe(`/association/support/${ticketId}`);
    // Business owners have their own support channel to the platform.
    expect(
      notificationTarget('/business', { objectType: 'SUPPORT_REQUEST', objectId: ticketId }),
    ).toBe(`/business/support/${ticketId}`);
  });
});

describe('Support recipient routing', () => {
  it('shows server recipients and sends the selected association on the company channel', async () => {
    const base = `/platform-tenant/api/companies/${company}/support-requests`;
    server.on(`GET ${base}`, () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 },
    }));
    server.on(`GET ${base}/recipients`, () => ({
      status: 200,
      body: [{ tenantId: tenant, displayName: 'Hiệp hội thử nghiệm' }],
    }));
    server.on(`POST ${base}`, () => ({
      status: 201,
      body: {
        ...initial,
        tenantId: null,
        requesterCompanyId: company,
        recipientTenantId: tenant,
        recipientName: 'Hiệp hội thử nghiệm',
      },
    }));
    render(
      <MemoryRouter>
        <SupportRequestList
          owner={{ kind: 'company', id: company }}
          canCreate
          requestPath={() => '/done'}
        />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await screen.findByRole('option', { name: 'Hiệp hội thử nghiệm' });
    await user.selectOptions(screen.getByLabelText('Nơi nhận hỗ trợ'), tenant);
    expect(screen.getByText('Hiệp hội thử nghiệm', { selector: 'strong' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Phân loại/), 'Hội viên');
    await user.type(screen.getByLabelText(/Tiêu đề/), 'Cần kiểm tra');
    await user.type(screen.getByLabelText(/Mô tả/), 'Chi tiết cần hỗ trợ');
    await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
    await waitFor(() => expect(server.callsTo(`POST ${base}`)).toHaveLength(1));
    expect(server.callsTo(`POST ${base}`)[0]?.body).toMatchObject({ recipientTenantId: tenant });
    expect(
      server.callsTo(`POST /platform-tenant/api/tenants/${tenant}/support-requests`),
    ).toHaveLength(0);
  });
  it('AA responds and resolves on the inbox channel, never on its requester channel', async () => {
    const base = `/platform-tenant/api/tenants/${tenant}/support-inbox/${ticketId}`;
    server.on(`GET ${base}/messages`, () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }));
    server.on(`POST ${base}/resolve`, () => ({
      status: 200,
      body: {
        ...initial,
        tenantId: null,
        requesterCompanyId: company,
        recipientTenantId: tenant,
        status: 'RESOLVED',
        resolutionText: 'Đã kiểm tra',
      },
    }));
    function Inbox() {
      const [data, setData] = useState<SupportRequest>({
        ...initial,
        tenantId: null,
        requesterCompanyId: company,
        recipientTenantId: tenant,
      });
      return (
        <SupportConversation
          data={data}
          inboxTenantId={tenant}
          onChange={setData}
          onRefresh={() => {}}
        />
      );
    }
    render(<Inbox />);
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Nội dung gửi'), 'resolve');
    await user.type(screen.getByLabelText('Kết quả xử lý'), 'Đã kiểm tra');
    await user.click(screen.getByRole('button', { name: 'Gửi kết quả và đánh dấu đã giải quyết' }));
    await screen.findByText('Đã kiểm tra');
    expect(server.callsTo(`POST ${base}/resolve`)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Đã giải quyết được' })).not.toBeInTheDocument();
  });
  it('routes association inbox notifications independently from AA requests to the platform', () => {
    expect(
      notificationTarget('/association', {
        objectType: 'ASSOCIATION_SUPPORT_REQUEST',
        objectId: ticketId,
      }),
    ).toBe(`/association/support/inbox/${ticketId}`);
    expect(
      notificationTarget('/business', {
        objectType: 'ASSOCIATION_SUPPORT_REQUEST',
        objectId: ticketId,
      }),
    ).toBeNull();
  });
});
