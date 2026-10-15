import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  billingPath: (p: string) => '/billing-payment' + p,
}));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
import { MerchantConfigurationCard } from '@/features/payment/components/MerchantConfigurationCard';
const id = '33333333-3333-4333-8333-333333333333';
const version = '44444444-4444-4444-8444-444444444444';
const tenant = '22222222-2222-4222-8222-222222222222';
afterEach(() => mock.request.mockReset());
function setup(configured = false, tenantId?: string) {
  mock.request.mockResolvedValue({
    merchantId: configured ? 'merchant-a' : null,
    credentialConfigured: configured,
    version: configured ? version : null,
  });
  const props = {
    channel: { paymentChannelId: id, providerCode: 'PAYOS', displayName: 'PayOS' },
    tenantId,
  };
  const view = render(<MerchantConfigurationCard {...props} />);
  return { ...view, props, user: userEvent.setup() };
}
it('SA configures PayOS with only the PayOS keys and never submits a secret reference', async () => {
  const app = setup();
  await app.user.click(await screen.findByRole('button', { name: 'Thiết lập tài khoản' }));
  await app.user.type(screen.getByLabelText(/^Client ID/), 'merchant-a');
  await app.user.type(screen.getByLabelText(/^API Key/), 'fixture-api');
  await app.user.type(screen.getByLabelText(/^Checksum Key/), 'fixture-checksum');
  await app.user.click(screen.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(true),
  );
  const call = mock.request.mock.calls.find(([, o]) => o?.method === 'PUT');
  if (!call) throw new Error('Merchant save request missing');
  const [path, options] = call;
  expect(path).toBe(`/billing-payment/api/admin/billing/payment-channels/${id}/merchant`);
  expect(options).toMatchObject({
    authenticated: true,
    replayOnUnauthorized: false,
    query: { iamScopeType: 'PLATFORM' },
    body: {
      merchantId: 'merchant-a',
      apiKey: 'fixture-api',
      checksumKey: 'fixture-checksum',
      expectedVersion: null,
    },
  });
  await waitFor(() => expect(screen.queryByLabelText(/^Checksum Key/)).not.toBeInTheDocument());
});
it('existing AA PayOS config starts with empty keys and blank saves preserve them', async () => {
  const app = setup(true, tenant);
  await app.user.click(await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' }));
  expect(screen.getByLabelText(/^API Key/)).toHaveValue('');
  expect(screen.getByLabelText(/^Checksum Key/)).toHaveValue('');
  await app.user.click(screen.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(true),
  );
  const call = mock.request.mock.calls.find(([, o]) => o?.method === 'PUT');
  if (!call) throw new Error('Merchant save request missing');
  const [path, options] = call;
  expect(path).toBe(`/billing-payment/api/billing/payment-channels/${id}/merchant`);
  expect(options).toMatchObject({
    query: { tenantId: tenant, iamScopeType: 'TENANT', iamScopeId: tenant },
    body: { merchantId: 'merchant-a', apiKey: null, checksumKey: null, expectedVersion: version },
  });
});
it('keeps entered keys after rerender and save failure, clears on success, supports show/hide', async () => {
  const app = setup(true);
  await app.user.click(await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' }));
  const key = screen.getByLabelText(/^API Key/);
  await app.user.type(key, 'replacement-key');
  app.rerender(<MerchantConfigurationCard {...app.props} />);
  expect(key).toHaveValue('replacement-key');
  expect(key).toHaveAttribute('type', 'password');
  const show = screen.getAllByRole('button', { name: /Hiện mật khẩu/ })[0];
  if (!show) throw new Error('Password visibility button missing');
  expect(show).toHaveAttribute('type', 'button');
  await app.user.click(show);
  expect(key).toHaveAttribute('type', 'text');
  mock.request.mockImplementation(async (_p, options) => {
    if (options?.method === 'PUT')
      throw new AppError({
        category: 'validation',
        status: 400,
        code: 'MERCHANT_CREDENTIAL_REQUIRED',
      });
    return { merchantId: 'merchant-a', credentialConfigured: true, version };
  });
  await app.user.click(screen.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
  await screen.findByText('Nhập đủ khóa cho tài khoản nhận tiền.');
  expect(key).toHaveValue('replacement-key');
  mock.request.mockResolvedValue({ merchantId: 'merchant-a', credentialConfigured: true, version });
  await app.user.click(screen.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
  await waitFor(() => expect(screen.queryByLabelText(/^API Key/)).not.toBeInTheDocument());
});
it('requires all keys on first save or merchant change', async () => {
  const app = setup(true);
  await app.user.click(await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' }));
  await app.user.clear(screen.getByLabelText(/^Client ID/));
  await app.user.type(screen.getByLabelText(/^Client ID/), 'merchant-b');
  await app.user.click(screen.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
  expect(
    await screen.findByText('Nhập đủ khóa kết nối cho tài khoản nhận tiền mới.'),
  ).toBeVisible();
  expect(mock.request.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(false);
});

it('tests the saved SA merchant without sending keys and shows an honest partial result', async () => {
  const app = setup(true);
  await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' });
  mock.request.mockImplementation(async (_p, o) =>
    o?.method === 'POST'
      ? { connected: true, credentialsVerified: false, checkedAt: '2026-10-13T15:00:00Z' }
      : { merchantId: 'merchant-a', credentialConfigured: true, version },
  );
  await app.user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' }));
  expect(await screen.findByText(/Nhà cung cấp đã phản hồi/)).toBeVisible();
  const call = mock.request.mock.calls.find(([, o]) => o?.method === 'POST');
  expect(call).toBeDefined();
  expect(call?.[0]).toBe(`/billing-payment/api/admin/billing/payment-channels/${id}/merchant/test`);
  expect(call?.[1]).toMatchObject({
    authenticated: true,
    replayOnUnauthorized: false,
    query: { iamScopeType: 'PLATFORM' },
    body: { expectedVersion: version },
  });
  expect(Object.keys(call?.[1].body)).toEqual(['expectedVersion']);
  expect(mock.request.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(false);
});
it('AA tests only its tenant and handles authentication failure without altering configuration', async () => {
  const app = setup(true, tenant);
  await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' });
  mock.request.mockImplementation(async (_p, o) => {
    if (o?.method === 'POST')
      throw new AppError({
        category: 'validation',
        status: 422,
        code: 'MERCHANT_TEST_AUTHENTICATION_FAILED',
      });
    return { merchantId: 'merchant-a', credentialConfigured: true, version };
  });
  await app.user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' }));
  expect(await screen.findByText(/Nhà cung cấp từ chối xác thực/)).toBeVisible();
  const call = mock.request.mock.calls.find(([, o]) => o?.method === 'POST');
  expect(call?.[0]).toBe(`/billing-payment/api/billing/payment-channels/${id}/merchant/test`);
  expect(call?.[1].query).toEqual({ tenantId: tenant, iamScopeType: 'TENANT', iamScopeId: tenant });
  expect(screen.getByRole('button', { name: 'Chỉnh sửa tài khoản' })).toBeEnabled();
});
it('requires save before testing and keeps draft keys untouched', async () => {
  const app = setup(true);
  await app.user.click(await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' }));
  await app.user.type(screen.getByLabelText(/^API Key/), 'draft-key');
  expect(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' })).toBeDisabled();
  expect(screen.getByText(/Lưu hoặc hủy thay đổi/)).toBeVisible();
  expect(screen.getByLabelText(/^API Key/)).toHaveValue('draft-key');
  expect(mock.request.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(false);
  await app.user.click(screen.getByRole('button', { name: 'Hủy bỏ' }));
  expect(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' })).toBeEnabled();
});
it('disables test until keys have been saved', async () => {
  setup();
  await screen.findByRole('button', { name: 'Thiết lập tài khoản' });
  expect(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' })).toBeDisabled();
});
it('blocks repeat clicks while the provider test is pending', async () => {
  const app = setup(true);
  await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' });
  let complete: ((value: unknown) => void) | undefined;
  mock.request.mockImplementation(async (_p, o) =>
    o?.method === 'POST'
      ? new Promise((resolve) => {
          complete = resolve;
        })
      : { merchantId: 'merchant-a', credentialConfigured: true, version },
  );
  await app.user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' }));
  expect(screen.getByRole('button', { name: 'Đang kiểm tra kết nối…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Chỉnh sửa tài khoản' })).toBeDisabled();
  expect(mock.request.mock.calls.filter(([, o]) => o?.method === 'POST')).toHaveLength(1);
  complete?.({ connected: true, credentialsVerified: true, checkedAt: '2026-10-13T15:00:00Z' });
  expect(await screen.findByText(/Kết nối và khóa đã được xác minh/)).toBeVisible();
});

it('shows the webhook registration result returned after saving', async () => {
  const app = setup();
  const saved = '55555555-5555-4555-8555-555555555555';
  await app.user.click(await screen.findByRole('button', { name: 'Thiết lập tài khoản' }));
  mock.request.mockImplementation(async (_p, o) =>
    o?.method === 'PUT'
      ? {
          merchantId: 'merchant-a',
          credentialConfigured: true,
          version: saved,
          webhookStatus: 'REJECTED',
        }
      : { merchantId: 'merchant-a', credentialConfigured: true, version: saved },
  );
  await app.user.type(screen.getByLabelText(/^Client ID/), 'merchant-a');
  await app.user.type(screen.getByLabelText(/^API Key/), 'fixture-api');
  await app.user.type(screen.getByLabelText(/^Checksum Key/), 'fixture-checksum');
  await app.user.click(screen.getByRole('button', { name: 'Lưu cấu hình tài khoản' }));
  expect(await screen.findByText(/PayOS từ chối đăng ký webhook/)).toBeVisible();
});
it('stays silent when no webhook is configured and reports a successful registration', async () => {
  const app = setup(true);
  await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' });
  let webhookStatus = 'NOT_CONFIGURED';
  mock.request.mockImplementation(async (_p, o) =>
    o?.method === 'POST'
      ? {
          connected: true,
          credentialsVerified: true,
          checkedAt: '2026-10-14T09:00:00Z',
          webhookStatus,
        }
      : { merchantId: 'merchant-a', credentialConfigured: true, version },
  );
  await app.user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' }));
  expect(await screen.findByText(/Kết nối và khóa đã được xác minh/)).toBeVisible();
  expect(screen.queryByText(/webhook/i)).not.toBeInTheDocument();
  webhookStatus = 'REGISTERED';
  await app.user.click(screen.getByRole('button', { name: 'Kiểm tra kết nối PayOS' }));
  expect(await screen.findByText(/Đã đăng ký webhook với PayOS/)).toBeVisible();
});
it('never shows a webhook URL or copy control', async () => {
  setup(true);
  await screen.findByRole('button', { name: 'Chỉnh sửa tài khoản' });
  expect(screen.queryByText('Webhook URL')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sao chép' })).not.toBeInTheDocument();
});

it('does not render or request merchant configuration for an unsupported channel', () => {
  const view = render(
    <MerchantConfigurationCard
      channel={{
        paymentChannelId: id,
        providerCode: 'UNSUPPORTED',
        displayName: 'Unsupported gateway',
      }}
    />,
  );
  expect(view.container).toBeEmptyDOMElement();
  expect(mock.request).not.toHaveBeenCalled();
});
