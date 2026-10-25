import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { platformPermissions } from '@tests/mocks/iamFixtures';
import {
  accountActions,
  type AdminAccountDetail,
} from '@/features/adminAccounts/model/accountAdministration';
import type { EmailTemplate } from '@/features/notificationAdmin/model/notificationContracts';
const id = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
function confirmationButton(name: string) {
  const button = screen.getAllByRole('button', { name }).at(-1);
  if (!button) throw new Error(`Missing confirmation button: ${name}`);
  return button;
}
function admin(path: string, routes: Parameters<typeof installIamServer>[0] = {}) {
  const authority = {
    ...platformPermissions(['SUPER_ADMIN']),
    permissions: [
      'iam.accounts.read',
      'iam.accounts.manage',
      'iam.sessions.force_revoke',
      'iam.roles.read',
      'iam.permissions.read',
      'iam.role_assignments.read',
    ],
  };
  const server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    'GET /iam/api/accounts/me/permissions': () => ({ status: 200, body: authority }),
    ...routes,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    ...renderApp(path, {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      },
    }),
    server,
  };
}
const account = (version: number): AdminAccountDetail => ({
  account: {
    accountId: id,
    email: 'target@example.com',
    displayName: 'Tài khoản đích',
    phone: null,
    status: 'ACTIVE',
    emailVerified: true,
    creationSource: 'INVITATION',
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
    version,
    lastSuccessfulLoginAt: null,
    mfaEnabled: false,
    activeSessionCount: 1,
  },
  failedLoginCount: 0,
  lockedUntil: null,
  lastFailedLoginAt: null,
  lastMfaFailureAt: null,
  effectiveSystemRoles: [],
});
describe('Critical admin governance workflows', () => {
  it('keeps account suspension, reactivation and deactivation without administrative lock actions', () => {
    const active = account(1).account;
    expect(accountActions(active, other)).toEqual(['suspend', 'deactivate']);
    expect(accountActions({ ...active, status: 'SUSPENDED' }, other)).toEqual([
      'reactivate',
      'deactivate',
    ]);
    expect(accountActions({ ...active, status: 'SUSPENDED', emailVerified: false }, other)).toEqual(
      ['deactivate'],
    );
    expect(accountActions({ ...active, status: 'DEACTIVATED' }, other)).toEqual(['reactivate']);
    expect(
      accountActions({ ...active, status: 'DEACTIVATED', emailVerified: false }, other),
    ).toEqual([]);
    expect(accountActions(active, active.accountId)).toEqual([]);
  });
  it('does not open admin data from an injected role when live IAM authority is absent', async () => {
    const { server } = admin('/admin/accounts', {
      'GET /iam/api/accounts/me/permissions': () => ({
        status: 200,
        body: platformPermissions([]),
      }),
    });
    expect(
      await screen.findByText(/Quyền Super Admin ở PLATFORM chưa được IAM xác nhận/),
    ).toBeInTheDocument();
    expect(server.callsTo('GET /iam/api/admin/accounts')).toHaveLength(0);
  });
  it('sends the reason with the exact account version, reloads a 409, and never retries the mutation', async () => {
    let reads = 0;
    const { user, server } = admin(`/admin/accounts/${id}`, {
      [`GET /iam/api/admin/accounts/${id}`]: () => ({
        status: 200,
        body: account(++reads === 1 ? 7 : 9),
      }),
      [`POST /iam/api/admin/accounts/${id}/suspend`]: () => ({
        status: 409,
        body: { code: 'CONCURRENCY_CONFLICT', status: 409 },
      }),
    });
    const suspend = await screen.findByRole('button', { name: 'Tạm ngưng' });
    expect(suspend).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Vô hiệu hóa' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Tạm ngưng target@/ })).not.toBeInTheDocument();
    await user.click(suspend);
    expect(confirmationButton('Tạm ngưng')).toBeDisabled();
    await user.type(screen.getByLabelText(/Lý do/), 'Lộ mật khẩu');
    await user.click(confirmationButton('Tạm ngưng'));
    await waitFor(() => expect(reads).toBeGreaterThan(1));
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/suspend`)[0]?.body).toEqual({
      reason: 'Lộ mật khẩu',
      version: 7,
    });
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/suspend`)).toHaveLength(1);
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Tạm ngưng' })[0]).toBeDisabled();
  });
  it('reactivates a verified deactivated account with the existing API and current version', async () => {
    let restored = false;
    const { user, server } = admin(`/admin/accounts/${id}`, {
      [`GET /iam/api/admin/accounts/${id}`]: () => {
        const detail = account(restored ? 8 : 7);
        return {
          status: 200,
          body: {
            ...detail,
            account: {
              ...detail.account,
              status: restored ? 'ACTIVE' : 'DEACTIVATED',
              statusReason: restored ? 'Đã xác minh chủ tài khoản' : null,
              statusChangedByName: restored ? 'Quản trị viên' : null,
            },
          },
        };
      },
      [`POST /iam/api/admin/accounts/${id}/reactivate`]: () => {
        restored = true;
        return { status: 200, body: account(8).account };
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Kích hoạt lại' }));
    expect(
      screen.getByText(/Thao tác áp dụng cho Tài khoản đích \(target@example\.com\)/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Các phiên làm việc hiện tại của tài khoản sẽ bị thu hồi khi đổi trạng thái/,
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Lý do/), 'Đã xác minh chủ tài khoản');
    await user.click(confirmationButton('Kích hoạt lại'));
    expect(await screen.findByRole('button', { name: 'Tạm ngưng' })).toBeInTheDocument();
    expect(screen.getByText('Đã xác minh chủ tài khoản')).toBeInTheDocument();
    expect(screen.getByText('Quản trị viên')).toBeInTheDocument();
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/reactivate`)).toHaveLength(1);
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/reactivate`)[0]?.body).toEqual({
      reason: 'Đã xác minh chủ tài khoản',
      version: 7,
    });
  });
  it('deactivates an account with a required reason', async () => {
    let deactivated = false;
    const { user, server } = admin(`/admin/accounts/${id}`, {
      [`GET /iam/api/admin/accounts/${id}`]: () => {
        const detail = account(deactivated ? 8 : 7);
        return {
          status: 200,
          body: {
            ...detail,
            account: { ...detail.account, status: deactivated ? 'DEACTIVATED' : 'ACTIVE' },
          },
        };
      },
      [`POST /iam/api/admin/accounts/${id}/deactivate`]: () => {
        deactivated = true;
        return { status: 200, body: { ...account(8).account, status: 'DEACTIVATED' } };
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Vô hiệu hóa' }));
    await user.type(screen.getByLabelText(/Lý do/), 'Ngừng sử dụng');
    await user.click(confirmationButton('Vô hiệu hóa'));
    expect(await screen.findByRole('button', { name: 'Kích hoạt lại' })).toBeInTheDocument();
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/deactivate`)).toHaveLength(1);
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/deactivate`)[0]?.body).toEqual({
      reason: 'Ngừng sử dụng',
      version: 7,
    });
  });
  it('keeps SYSTEM role definitions immutable', async () => {
    const { server } = admin(`/admin/access/roles/${id}`, {
      [`GET /iam/api/roles/${id}`]: () => ({
        status: 200,
        body: {
          roleId: id,
          code: 'SUPER_ADMIN',
          name: 'Quản trị viên',
          description: null,
          roleType: 'SYSTEM',
          ownerScopeType: 'PLATFORM',
          ownerScopeId: null,
          status: 'ACTIVE',
          version: 4,
        },
      }),
      [`GET /iam/api/roles/${id}/permissions`]: () => ({ status: 200, body: [] }),
    });
    expect(
      await screen.findByText(/Vai trò hệ thống do BizConnect quản lý nên không sửa được/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu bộ quyền' })).not.toBeInTheDocument();
    expect(
      server.requests.filter((r) => r.method !== 'GET' && r.path.includes('/roles')),
    ).toHaveLength(0);
  });
  it('preserves a redacted SMTP credential with null, sends version, and never pre-fills a mask', async () => {
    const c = {
      emailConfigurationId: id,
      notificationProviderId: other,
      providerCode: 'PLATFORM_SMTP',
      smtpHost: 'smtp.example.com',
      smtpPort: 587,
      securityMode: 'STARTTLS',
      authType: 'USER_PASSWORD',
      username: 'sender',
      credentialConfigured: true,
      fromEmail: 'sender@example.com',
      fromDisplayName: 'BizConnect',
      replyToEmail: null,
      status: 'INACTIVE',
      isDefault: true,
      version: 5,
      createdByAccountId: id,
      updatedByAccountId: null,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    };
    const { user, server } = admin('/admin/notifications/email', {
      'GET /notification/api/admin/email-configuration': () => ({
        status: 200,
        body: { configured: true, configuration: c },
      }),
      'PUT /notification/api/admin/email-configuration': () => ({
        status: 200,
        body: { ...c, version: 6 },
      }),
    });
    const field = await screen.findByLabelText(/Mật khẩu \/ App Password/);
    expect(field).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() =>
      expect(server.callsTo('PUT /notification/api/admin/email-configuration')).toHaveLength(1),
    );
    expect(server.callsTo('PUT /notification/api/admin/email-configuration')[0]?.body).toEqual({
      version: 5,
      smtpHost: c.smtpHost,
      smtpPort: 587,
      securityMode: 'STARTTLS',
      authType: 'USER_PASSWORD',
      username: 'sender',
      credential: null,
      fromEmail: c.fromEmail,
      fromDisplayName: c.fromDisplayName,
      replyToEmail: null,
    });
  });
  it('activates a system email version against the active version without language selection', async () => {
    const t: EmailTemplate = {
      notificationTemplateId: id,
      code: 'DEMO_NOTICE',
      name: 'Mẫu thử',
      status: 'ACTIVE',
      allowedPlaceholders: ['displayName'],
      requiredPlaceholders: [],
      versions: [
        {
          templateVersionId: id,
          versionNo: 1,
          channel: 'EMAIL',
          subjectTemplate: 'Xin chào',
          bodyTemplate: 'Xin chào {{displayName}}',
          isActive: true,
          createdAt: '2026-10-01T00:00:00Z',
          activatedAt: '2026-10-01T00:00:00Z',
        },
        {
          templateVersionId: other,
          versionNo: 2,
          channel: 'EMAIL',
          subjectTemplate: 'Phiên bản mới',
          bodyTemplate: '<b>{{displayName}}</b>',
          isActive: false,
          createdAt: '2026-10-02T00:00:00Z',
          activatedAt: null,
        },
      ],
    };
    const { user, server } = admin(`/admin/notifications/templates/${id}`, {
      [`GET /notification/api/admin/email-templates/${id}`]: () => ({ status: 200, body: t }),
      [`POST /notification/api/admin/email-templates/${id}/versions/${other}/activate`]: () => ({
        status: 200,
        body: t.versions[1],
      }),
    });
    expect(await screen.findByText('<b>{{displayName}}</b>')).toBeInTheDocument();
    expect(screen.queryByLabelText('Locale')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Kích hoạt phiên bản 2' }));
    await user.click(confirmationButton('Kích hoạt phiên bản 2'));
    await waitFor(() =>
      expect(
        server.callsTo(
          `POST /notification/api/admin/email-templates/${id}/versions/${other}/activate`,
        ),
      ).toHaveLength(1),
    );
    expect(
      server.callsTo(
        `POST /notification/api/admin/email-templates/${id}/versions/${other}/activate`,
      )[0]?.body,
    ).toEqual({ expectedActiveVersionId: id });
  });
});

it('SA browses only the three immutable SYSTEM definitions in PLATFORM without selecting a tenant', async () => {
  const codes = ['SUPER_ADMIN', 'ASSOCIATION_ADMIN', 'BUSINESS_OWNER'];
  const { server } = admin('/admin/access/roles', {
    'GET /iam/api/roles': () => ({
      status: 200,
      body: {
        items: codes.map((code, i) => ({
          roleId: `role-${i}`,
          code,
          name: code,
          roleType: 'SYSTEM',
          ownerScopeType: 'PLATFORM',
          ownerScopeId: null,
          status: 'ACTIVE',
          version: 0,
        })),
        page: 1,
        pageSize: 20,
        total: 3,
      },
    }),
  });
  for (const code of codes)
    expect(await screen.findByRole('link', { name: code })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tạo CUSTOM role' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Tenant ID/)).not.toBeInTheDocument();
  expect(server.callsTo('GET /iam/api/roles')).toHaveLength(1);
});

describe('Sole association administrator', () => {
  it.each([true, false])(
    'handles handover delivery honestly (email accepted: %s)',
    async (emailAccepted) => {
      let handed = false;
      const { user, server } = admin(`/admin/accounts/${id}`, {
        [`GET /iam/api/admin/accounts/${id}`]: () => {
          const detail = account(handed ? 8 : 7);
          return {
            status: 200,
            body: {
              ...detail,
              effectiveSystemRoles: ['ASSOCIATION_ADMIN'],
              soleAdministratorOfTenants: [other],
              account: {
                ...detail.account,
                email: handed ? 'new-admin@example.com' : 'target@example.com',
              },
            },
          };
        },
        [`POST /iam/api/admin/accounts/${id}/handover`]: () => {
          handed = true;
          return { status: 200, body: { account: account(8).account, emailAccepted } };
        },
      });
      expect(await screen.findByText(/Đây là quản trị viên duy nhất của/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Tạm ngưng' }));
      expect(
        screen.getByText(/Cảnh báo: đây là quản trị viên duy nhất của hiệp hội/),
      ).toBeInTheDocument();
      await user.click(screen.getAllByRole('button', { name: 'Hủy' }).at(-1) as HTMLElement);
      await user.click(screen.getByRole('button', { name: 'Bàn giao cho người khác' }));
      const handover = confirmationButton('Bàn giao');
      expect(handover).toBeDisabled();
      await user.type(screen.getByLabelText(/Email người nhận/), 'target@example.com');
      await user.type(screen.getByLabelText(/Tên người nhận/), 'Người quản trị mới');
      await user.type(screen.getByLabelText(/Lý do/), 'Người quản trị cũ đã nghỉ việc');
      // Handing over to the same address changes nothing and is refused.
      expect(confirmationButton('Bàn giao')).toBeDisabled();
      await user.clear(screen.getByLabelText(/Email người nhận/));
      await user.type(screen.getByLabelText(/Email người nhận/), 'new-admin@example.com');
      await user.click(confirmationButton('Bàn giao'));
      expect(
        await screen.findByText('new-admin@example.com', { selector: 'dd' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          emailAccepted ? /Người nhận cần xác minh email mới/ : /chưa gửi được mật khẩu tạm/,
        ),
      ).toBeVisible();
      expect(
        screen.queryByText('Đã bàn giao tài khoản. Mật khẩu tạm đã được gửi tới email mới.'),
      ).not.toBeInTheDocument();
      expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/handover`)[0]?.body).toEqual({
        email: 'new-admin@example.com',
        displayName: 'Người quản trị mới',
        reason: 'Người quản trị cũ đã nghỉ việc',
        version: 7,
      });
    },
  );
});
