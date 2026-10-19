import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import {
  FCM_CONFIGURATION,
  type FcmConfiguration,
} from '@/features/notificationAdmin/model/fcmContracts';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';
import { platformPermissions } from '../mocks/iamFixtures';

const empty: FcmConfiguration = {
  configured: false,
  enabled: false,
  source: 'SERVER',
  projectId: null,
  clientEmail: null,
  credentialConfigured: false,
  version: null,
  updatedAt: null,
};
const stored: FcmConfiguration = {
  ...empty,
  configured: true,
  enabled: true,
  source: 'DATABASE',
  projectId: 'sample-project',
  clientEmail: 'sender@sample-project.iam.gserviceaccount.com',
  credentialConfigured: true,
  version: 0,
};
const imported = {
  type: 'service_account',
  project_id: stored.projectId,
  client_email: stored.clientEmail,
  private_key: 'SYNTHETIC_PRIVATE_KEY_FOR_UI_TEST_ONLY',
  token_uri: 'https://ignored.example.test',
};
function setup(initial = empty) {
  let configuration = initial;
  const server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: platformPermissions(['SUPER_ADMIN']),
    }),
    [`GET ${FCM_CONFIGURATION}`]: () => ({ status: 200, body: configuration }),
    [`PUT ${FCM_CONFIGURATION}`]: (request) => {
      configuration = {
        ...stored,
        enabled: (request.body as { enabled: boolean }).enabled,
        version: configuration.version === null ? 0 : configuration.version + 1,
      };
      return { status: 200, body: configuration };
    },
    [`POST ${FCM_CONFIGURATION}/test`]: () => ({
      status: 200,
      body: { connectionVerified: true, code: 'FCM_CONNECTION_VERIFIED' },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    server,
    ...renderApp('/admin/notifications/firebase', {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      },
    }),
  };
}
function serviceAccountFile() {
  return new File([JSON.stringify(imported)], 'service-account.json', { type: 'application/json' });
}

it('imports identity from JSON, saves the private key once and tests only the saved configuration', async () => {
  const { user, server } = setup();
  const file = await screen.findByLabelText('Nhập file JSON tài khoản dịch vụ');
  expect(screen.getByRole('link', { name: 'Cấu hình Firebase' })).toHaveAttribute(
    'href',
    '/admin/notifications/firebase',
  );
  expect(screen.getByRole('button', { name: 'Lưu cấu hình' })).toBeDisabled();
  await user.upload(file, serviceAccountFile());
  expect(await screen.findByDisplayValue('sample-project')).toBeInTheDocument();
  expect(screen.getByLabelText('Email tài khoản dịch vụ')).toHaveValue(stored.clientEmail);
  expect(screen.getByLabelText('Khóa riêng')).toHaveValue('Đã đọc từ file JSON');
  expect(document.body.textContent).not.toContain(imported.private_key);
  expect(screen.getByRole('button', { name: 'Kiểm tra kết nối' })).toBeDisabled();
  await user.click(screen.getByLabelText('Bật gửi thông báo Android'));
  await user.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  expect(await screen.findByText('Đã lưu cấu hình Firebase.')).toBeInTheDocument();
  expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)[0]?.body).toEqual({
    version: null,
    projectId: imported.project_id,
    clientEmail: imported.client_email,
    privateKey: imported.private_key,
    enabled: true,
  });
  await waitFor(() => expect(screen.getByLabelText('Khóa riêng')).toHaveValue('Đã cấu hình'));
  const test = screen.getByRole('button', { name: 'Kiểm tra kết nối' });
  await waitFor(() => expect(test).toBeEnabled());
  await user.click(test);
  expect(
    await screen.findByText(/Google đã xác nhận kết nối và quyền gửi FCM/),
  ).toBeInTheDocument();
  expect(server.callsTo(`POST ${FCM_CONFIGURATION}/test`)[0]?.body).toEqual({ version: 0 });
});

it.each([
  [
    JSON.stringify({ project_info: { project_id: 'mobile-project' } }),
    'Đây là google-services.json của Android.',
  ],
  ['not valid json', 'File không đúng định dạng JSON.'],
  [JSON.stringify({ type: 'external_account' }), 'File thiếu Project ID'],
] as const)('refuses an unsuitable JSON file without saving it (%s)', async (content, error) => {
  const { user, server } = setup();
  await user.upload(
    await screen.findByLabelText('Nhập file JSON tài khoản dịch vụ'),
    new File([content], 'firebase.json', { type: 'application/json' }),
  );
  expect(await screen.findByText((text) => text.startsWith(error))).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Lưu cấu hình' })).toBeDisabled();
  expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)).toHaveLength(0);
});

it('keeps an imported account after a rejected save and allows retry without re-import', async () => {
  const { user, server } = setup();
  server.on(`PUT ${FCM_CONFIGURATION}`, () => ({
    status: 400,
    body: { code: 'FCM_PRIVATE_KEY_INVALID' },
  }));
  await user.upload(
    await screen.findByLabelText('Nhập file JSON tài khoản dịch vụ'),
    serviceAccountFile(),
  );
  await screen.findByDisplayValue('sample-project');
  await user.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  expect(await screen.findByText(/Khóa riêng không hợp lệ/)).toBeInTheDocument();
  expect(screen.getByLabelText('Project ID')).toHaveValue(imported.project_id);
  expect(screen.getByLabelText('Khóa riêng')).toHaveValue('Đã đọc từ file JSON');
  await user.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  await waitFor(() => expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)).toHaveLength(2));
});

it('shows both choices and saves off and back on while retaining the saved key', async () => {
  const { user, server } = setup(stored);
  expect(await screen.findByRole('radio', { name: 'Bật gửi thông báo Android' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'Tắt gửi thông báo Android' }));
  expect(screen.getByText('Đang bật', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Kiểm tra kết nối' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  await waitFor(() => expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)).toHaveLength(1));
  expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)[0]?.body).toMatchObject({
    version: 0,
    enabled: false,
    privateKey: null,
  });
  expect(await screen.findByText('Đang tắt', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Tắt gửi thông báo Android' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'Bật gửi thông báo Android' }));
  await user.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  await waitFor(() => expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)).toHaveLength(2));
  expect(server.callsTo(`PUT ${FCM_CONFIGURATION}`)[1]?.body).toMatchObject({
    version: 1,
    enabled: true,
    privateKey: null,
  });
  expect(await screen.findByText('Đang bật', { selector: 'strong' })).toBeInTheDocument();
});

it('shows an unsuccessful Google validation without claiming the connection succeeded', async () => {
  const { user, server } = setup(stored);
  server.on(`POST ${FCM_CONFIGURATION}/test`, () => ({
    status: 200,
    body: { connectionVerified: false, code: 'FCM_AUTHENTICATION_FAILED' },
  }));
  await user.click(await screen.findByRole('button', { name: 'Kiểm tra kết nối' }));
  expect(
    await screen.findByText(/Google từ chối xác thực hoặc tài khoản chưa có quyền gửi FCM/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Google đã xác nhận kết nối và quyền gửi FCM/)).not.toBeInTheDocument();
});
