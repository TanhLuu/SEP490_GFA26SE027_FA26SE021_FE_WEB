import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';

const TOKEN = 'I'.repeat(43);
const inspection = (accountExists = false) => ({
  valid: true,
  inviteeEmail: 'staff@example.test',
  role: { code: 'OPAQUE_ROLE', name: 'Nhân viên' },
  targetScopeType: 'TENANT',
  targetScopeId: 'tenant-reference',
  expiresAt: '2030-01-01T00:00:00Z',
  accountExists,
});
const accepted = {
  invitationId: 'invitation-reference',
  accountId: 'account-reference',
  assignmentId: 'assignment-reference',
  accountCreated: true,
};

describe('Invitation email action', () => {
  it('removes the URL token and registers a new invitee with the exact IAM contract', async () => {
    const server = installIamServer({
      'POST /iam/api/access-invitations/inspect': () => ({ status: 200, body: inspection() }),
      'POST /iam/api/access-invitations/accept/register': () => ({ status: 201, body: accepted }),
    });
    const { user, router } = renderApp(`/accept-invitation?token=${TOKEN}`);
    await user.click(await screen.findByRole('button', { name: 'Kiểm tra lời mời' }));
    expect(router.state.location.search).toBe('');
    await user.type(await screen.findByLabelText(/^Họ và tên/), 'Invited Staff');
    await user.type(screen.getByLabelText(/^Mật khẩu mới/), 'Invitation#Pass42');
    await user.type(screen.getByLabelText(/^Nhập lại mật khẩu mới/), 'Invitation#Pass42');
    await user.click(screen.getByRole('button', { name: 'Nhận lời mời' }));
    expect(await screen.findByText(/Đã nhận lời mời/)).toBeInTheDocument();
    const request = server.callsTo('POST /iam/api/access-invitations/accept/register')[0];
    expect(request?.body).toEqual({
      token: TOKEN,
      displayName: 'Invited Staff',
      password: 'Invitation#Pass42',
    });
    expect(request?.authorization).toBeNull();
  });

  it('accepts using the restored user session without requesting a new password', async () => {
    const server = installIamServer({
      ...signedInHandlers(),
      'POST /iam/api/access-invitations/inspect': () => ({ status: 200, body: inspection(true) }),
      'POST /iam/api/access-invitations/accept': () => ({
        status: 200,
        body: { ...accepted, accountCreated: false },
      }),
    });
    const storage = createMemoryStore();
    persistedSession(storage);
    const { user } = renderApp(`/accept-invitation?token=${TOKEN}`, { storage });
    await user.click(await screen.findByRole('button', { name: 'Kiểm tra lời mời' }));
    await user.click(await screen.findByRole('button', { name: 'Nhận lời mời' }));
    expect(await screen.findByText(/Đã nhận lời mời/)).toBeInTheDocument();
    const request = server.callsTo('POST /iam/api/access-invitations/accept')[0];
    expect(request?.body).toEqual({ token: TOKEN });
    expect(request?.authorization).toMatch(/^Bearer /);
    expect(screen.queryByLabelText(/^Mật khẩu mới/)).not.toBeInTheDocument();
  });
});
