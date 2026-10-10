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
  it('sends exact account version without a reason, reloads a 409, and never retries the mutation', async () => {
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
    expect(suspend).toHaveClass('bg-warning/10');
    expect(screen.getByRole('button', { name: 'Vô hiệu hóa' })).toHaveClass('bg-danger');
    expect(screen.queryByRole('button', { name: /Tạm ngưng target@/ })).not.toBeInTheDocument();
    await user.click(suspend);
    expect(screen.queryByLabelText(/Lý do/)).not.toBeInTheDocument();
    await user.click(confirmationButton('Tạm ngưng'));
    await waitFor(() => expect(reads).toBeGreaterThan(1));
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/suspend`)[0]?.body).toEqual({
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
            account: { ...detail.account, status: restored ? 'ACTIVE' : 'DEACTIVATED' },
          },
        };
      },
      [`POST /iam/api/admin/accounts/${id}/reactivate`]: () => {
        restored = true;
        return { status: 200, body: account(8).account };
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Kích hoạt lại' }));
    expect(screen.getByText(/Thao tác áp dụng cho target@example.com/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Lý do/)).not.toBeInTheDocument();
    await user.click(confirmationButton('Kích hoạt lại'));
    expect(await screen.findByRole('button', { name: 'Tạm ngưng' })).toBeInTheDocument();
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/reactivate`)).toHaveLength(1);
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/reactivate`)[0]?.body).toEqual({
      version: 7,
    });
  });
  it('deactivates an account with version only and no reason input', async () => {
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
    expect(screen.queryByLabelText(/Lý do/)).not.toBeInTheDocument();
    await user.click(confirmationButton('Vô hiệu hóa'));
    expect(await screen.findByRole('button', { name: 'Kích hoạt lại' })).toBeInTheDocument();
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/deactivate`)).toHaveLength(1);
    expect(server.callsTo(`POST /iam/api/admin/accounts/${id}/deactivate`)[0]?.body).toEqual({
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
    expect(await screen.findByText(/Vai trò SYSTEM bất biến/)).toBeInTheDocument();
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
      'GET /notification/api/admin/email-configuration/providers': () => ({
        status: 200,
        body: [
          {
            notificationProviderId: other,
            providerCode: 'PLATFORM_SMTP',
            name: 'SMTP',
            status: 'ACTIVE',
          },
        ],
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
  it('does not expose close or ledger repair for a NEED_REVIEW batch', async () => {
    admin(`/admin/finance/reconciliation/${id}`, {
      [`GET /billing-payment/api/billing/reconciliations/${id}`]: () => ({
        status: 200,
        body: {
          batchId: id,
          providerCode: 'MOMO',
          periodStart: '2026-10-01T00:00:00Z',
          periodEnd: '2026-10-02T00:00:00Z',
          status: 'NEED_REVIEW',
          closedAt: null,
          items: [
            {
              itemId: other,
              paymentTransactionId: null,
              providerTransactionId: 'provider-1',
              providerAmount: 1000,
              systemAmount: null,
              matchStatus: 'MISSING_SYSTEM',
              note: 'Verified mismatch',
            },
          ],
        },
      }),
    });
    expect(await screen.findByText(/Còn chênh lệch cần kiểm tra/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đóng batch đã khớp' })).not.toBeInTheDocument();
    expect(screen.getByText('MISSING_SYSTEM')).toBeInTheDocument();
  });
  it('persists a reconciliation request before POST and manually recovers the same batch and period', async () => {
    window.sessionStorage.clear();
    const { user, server } = admin('/admin/finance/reconciliation', {
      'POST /billing-payment/api/billing/reconciliations': (request) => {
        const draft = window.sessionStorage.getItem(
          'bizconnect.reconciliation.draft.3d2b1c0a-0000-4000-8000-000000000002',
        );
        expect(draft).not.toBeNull();
        if (draft === null) throw new Error('Reconciliation request was not persisted.');
        expect(JSON.parse(draft)).toEqual(request.body);
        return { status: 503, body: { code: 'IAM_DEPENDENCY_UNAVAILABLE', status: 503 } };
      },
    });
    await user.type(await screen.findByLabelText(/Bắt đầu kỳ/), '2026-10-01T00:00:00Z');
    await user.type(screen.getByLabelText(/Kết thúc kỳ/), '2026-10-02T00:00:00Z');
    await user.click(screen.getByRole('button', { name: 'Xem lại kỳ đối soát' }));
    await user.click(screen.getByRole('button', { name: 'Tạo batch và truy vấn provider' }));
    await user.click(confirmationButton('Tạo batch và truy vấn provider'));
    await user.click(
      await screen.findByRole('button', { name: 'Khôi phục cùng yêu cầu đối soát' }),
    );
    await user.click(confirmationButton('Khôi phục cùng yêu cầu đối soát'));
    await waitFor(() =>
      expect(server.callsTo('POST /billing-payment/api/billing/reconciliations')).toHaveLength(2),
    );
    const attempts = server.callsTo('POST /billing-payment/api/billing/reconciliations');
    expect(attempts[0]?.body).toEqual(attempts[1]?.body);
    window.sessionStorage.clear();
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
