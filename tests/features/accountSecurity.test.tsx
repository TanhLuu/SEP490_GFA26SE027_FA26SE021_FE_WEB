import { screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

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
afterEach(() => vi.restoreAllMocks());
