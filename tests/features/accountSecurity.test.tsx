import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type { SessionDto } from '@/features/account/model/types';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { problem } from '@tests/mocks/iamFixtures';

const MFA = '/iam/api/accounts/me/mfa';
const CODES = ['TEST-RECOVERY-ONE', 'TEST-RECOVERY-TWO'] as const;
function security(
  handlers: Parameters<typeof installIamServer>[0] = {},
  path = '/account/security',
) {
  const server = installIamServer({
    ...signedInHandlers(),
    [`GET ${MFA}`]: () => ({
      status: 200,
      body: {
        enabled: true,
        factorType: 'TOTP',
        verifiedAt: null,
        recoveryCodesRemaining: 1,
        requiredByPolicy: false,
      },
    }),
    'GET /iam/api/accounts/me/sessions': () => ({ status: 200, body: [] }),
    'GET /iam/api/accounts/me/devices': () => ({ status: 200, body: [] }),
    ...handlers,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { ...renderApp(path, { storage }), server };
}
async function regenerate(user: ReturnType<typeof renderApp>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Tạo lại mã khôi phục' }));
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/^Mật khẩu hiện tại/), 'ExamplePass42!');
  await user.click(within(dialog).getByRole('button', { name: 'Tạo mã mới' }));
}
it('shows regenerated codes immediately in a focused one-time dialog and clears them on acknowledgement', async () => {
  const { user, server, storage } = security({
    [`POST ${MFA}/recovery-codes/regenerate`]: () => ({
      status: 200,
      body: { recoveryCodes: CODES, requiresReauthentication: false },
    }),
  });
  await regenerate(user);
  const dialog = await screen.findByRole('dialog', { name: 'Mã khôi phục mới' });
  expect(within(dialog).getByRole('heading', { name: 'Mã khôi phục mới' })).toHaveFocus();
  for (const code of CODES) expect(within(dialog).getByText(code)).toBeVisible();
  expect(storage.get('bizconnect.iam.session')).not.toContain(CODES[0]);
  expect(window.localStorage.getItem('bizconnect.iam.session')).toBeNull();
  expect(server.callsTo(`POST ${MFA}/recovery-codes/regenerate`)[0]?.body).toEqual({
    currentPassword: 'ExamplePass42!',
  });
  const next = within(dialog).getByRole('button', { name: 'Tiếp tục' });
  expect(next).toBeDisabled();
  await user.click(within(dialog).getByLabelText('Tôi đã lưu các mã khôi phục ở nơi an toàn.'));
  await user.click(next);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText(CODES[0])).not.toBeInTheDocument();
  expect(screen.getByText('Đã tạo mã khôi phục mới.')).toBeInTheDocument();
  // A second generation shows only the new result; acknowledgement must be given again.
  server.on(`POST ${MFA}/recovery-codes/regenerate`, () => ({
    status: 200,
    body: { recoveryCodes: ['TEST-REPLACEMENT'], requiresReauthentication: false },
  }));
  await regenerate(user);
  expect(await screen.findByText('TEST-REPLACEMENT')).toBeVisible();
  expect(screen.queryByText(CODES[0])).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Tiếp tục' }),
  ).toBeDisabled();
});
it('does not claim success or crash if IAM returns no recovery codes', async () => {
  const { user } = security({
    [`POST ${MFA}/recovery-codes/regenerate`]: () => ({
      status: 200,
      body: { recoveryCodes: [], requiresReauthentication: false },
    }),
  });
  await regenerate(user);
  expect(await screen.findByText(/IAM không trả về mã khôi phục mới/)).toBeVisible();
  expect(screen.queryByRole('dialog', { name: 'Mã khôi phục mới' })).not.toBeInTheDocument();
});
it('requires recent MFA and never automatically repeats code regeneration', async () => {
  const { user, server } = security({
    [`POST ${MFA}/recovery-codes/regenerate`]: () => problem(401, 'MFA_REAUTHENTICATION_REQUIRED'),
    [`POST ${MFA}/reverify`]: () => ({ status: 204 }),
  });
  await regenerate(user);
  await user.type(await screen.findByLabelText(/Mã xác thực 6 số/), '123456');
  await user.click(screen.getByRole('button', { name: 'Xác minh' }));
  expect(await screen.findByText('Đã xác minh. Vui lòng thực hiện lại thao tác.')).toBeVisible();
  expect(server.callsTo(`POST ${MFA}/recovery-codes/regenerate`)).toHaveLength(1);
});
function session(overrides: Partial<SessionDto> = {}): SessionDto {
  return {
    sessionId: 'session-one',
    deviceId: 'device-one',
    deviceName: 'Chrome · Windows',
    platform: 'Windows',
    browser: 'Chrome',
    ipAddress: null,
    createdAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
    idleExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    absoluteExpiresAt: new Date(Date.now() + 600_000).toISOString(),
    mfaVerified: false,
    revokedAt: null,
    isCurrent: true,
    ...overrides,
  };
}
it('keeps password-only sessions, hides ended sessions and refreshes both lists when returning to the tab', async () => {
  const { server } = security(
    {
      'GET /iam/api/accounts/me/sessions': () => ({
        status: 200,
        body: [
          session(),
          session({
            sessionId: 'ended',
            deviceName: 'Ended device',
            revokedAt: new Date().toISOString(),
          }),
          session({
            sessionId: 'expired',
            deviceName: 'Expired device',
            idleExpiresAt: new Date(0).toISOString(),
          }),
        ],
      }),
      'GET /iam/api/accounts/me/devices': () => ({
        status: 200,
        body: [
          {
            deviceId: 'device-one',
            deviceName: 'Chrome · Windows',
            platform: 'Windows',
            browser: 'Chrome',
            firstSeenAt: new Date().toISOString(),
            lastSeenAt: new Date().toISOString(),
            revokedAt: null,
          },
        ],
      }),
    },
    '/account/sessions',
  );
  expect(await screen.findByText('Phiên hiện tại')).toBeVisible();
  expect(screen.queryByText('Ended device')).not.toBeInTheDocument();
  expect(screen.queryByText('Expired device')).not.toBeInTheDocument();
  expect(screen.getByText('Thiết bị này')).toBeVisible();
  server.on('GET /iam/api/accounts/me/sessions', () => ({ status: 200, body: [] }));
  server.on('GET /iam/api/accounts/me/devices', () => ({ status: 200, body: [] }));
  fireEvent(window, new Event('focus'));
  expect(await screen.findByText('Không có phiên đăng nhập nào đang hoạt động.')).toBeVisible();
  expect(await screen.findByText('Chưa có thiết bị nào được ghi nhận.')).toBeVisible();
});
it('shows reload errors even when an older session list is cached', async () => {
  const { user, server } = security(
    { 'GET /iam/api/accounts/me/sessions': () => ({ status: 200, body: [session()] }) },
    '/account/sessions',
  );
  expect(await screen.findByText('Phiên hiện tại')).toBeVisible();
  server.on('GET /iam/api/accounts/me/sessions', () => problem(503, 'SERVICE_UNAVAILABLE'));
  await user.click(screen.getByRole('button', { name: 'Tải lại' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.getByText('Phiên hiện tại')).toBeVisible();
});
afterEach(() => vi.restoreAllMocks());
it('removes newly expired sessions locally without polling IAM to keep an idle session alive', async () => {
  const record = session();
  const { server } = security(
    {
      'GET /iam/api/accounts/me/sessions': () => ({ status: 200, body: [record] }),
    },
    '/account/sessions',
  );
  expect(await screen.findByText('Phiên hiện tại')).toBeVisible();
  const count = server.requests.length;
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 120_000);
  await waitFor(() => expect(screen.queryByText('Phiên hiện tại')).not.toBeInTheDocument(), {
    timeout: 2_500,
  });
  expect(server.requests.length).toBe(count);
});
