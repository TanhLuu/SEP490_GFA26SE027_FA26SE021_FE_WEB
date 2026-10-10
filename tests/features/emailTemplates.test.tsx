import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { platformPermissions } from '@tests/mocks/iamFixtures';
import { type EmailTemplate } from '@/features/notificationAdmin/model/notificationContracts';

const id = '11111111-1111-4111-8111-111111111111';
const legacyId = '22222222-2222-4222-8222-222222222222';
const archivedId = '33333333-3333-4333-8333-333333333333';
const path = `/notification/api/admin/email-templates/${id}`;
const template: EmailTemplate = {
  notificationTemplateId: id,
  code: 'PASSWORD_RESET_EMAIL',
  name: 'Đặt lại mật khẩu',
  status: 'ACTIVE',
  allowedPlaceholders: ['actionUrl', 'expiresAt'],
  requiredPlaceholders: ['actionUrl', 'expiresAt'],
  versions: [],
};
function setup(value: EmailTemplate, routes: Parameters<typeof installIamServer>[0] = {}) {
  const server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: platformPermissions(['SUPER_ADMIN']),
    }),
    [`GET ${path}`]: () => ({ status: 200, body: value }),
    ...routes,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    server,
    ...renderApp(`/admin/notifications/templates/${id}`, {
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

describe('Email templates without locale', () => {
  it('sends only content and retains edits after a failed create for an explicit retry', async () => {
    let attempts = 0;
    const { server, user } = setup(template, {
      [`POST ${path}/versions`]: () =>
        ++attempts === 1
          ? { status: 400, body: { code: 'EMAIL_TEMPLATE_INVALID' } }
          : { status: 201, body: { templateVersionId: id } },
    });
    const subject = await screen.findByLabelText(/Tiêu đề/);
    const body = screen.getByLabelText(/Nội dung mẫu/);
    expect(screen.queryByLabelText('Locale')).not.toBeInTheDocument();
    await user.type(subject, 'Thông báo bảo mật');
    // Paste literal template braces; user-event type interprets braces as keyboard syntax.
    await user.click(body);
    await user.paste('Mở {{actionUrl}} trước {{expiresAt}}.');
    await user.click(screen.getByRole('button', { name: 'Tạo phiên bản' }));
    await waitFor(() => expect(server.callsTo(`POST ${path}/versions`)).toHaveLength(1));
    expect(subject).toHaveValue('Thông báo bảo mật');
    expect(body).toHaveValue('Mở {{actionUrl}} trước {{expiresAt}}.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tạo phiên bản' })).toBeEnabled(),
    );
    await user.click(screen.getByRole('button', { name: 'Tạo phiên bản' }));
    await waitFor(() => expect(server.callsTo(`POST ${path}/versions`)).toHaveLength(2));
    for (const call of server.callsTo(`POST ${path}/versions`)) {
      expect(call.body).toEqual({
        subjectTemplate: 'Thông báo bảo mật',
        bodyTemplate: 'Mở {{actionUrl}} trước {{expiresAt}}.',
      });
    }
  });

  it('shows historical content and allows activation with the existing active version ID', async () => {
    const version = {
      versionNo: 1,
      channel: 'EMAIL',
      subjectTemplate: 'Security notice',
      bodyTemplate: '{{actionUrl}} {{expiresAt}}',
      createdAt: '2026-10-01T00:00:00Z',
      activatedAt: null,
    };
    const versions = [
      { ...version, templateVersionId: legacyId, isActive: true },
      { ...version, templateVersionId: archivedId, versionNo: 2, isActive: false },
    ];
    const { server, user } = setup(
      { ...template, versions },
      {
        [`POST ${path}/versions/${archivedId}/activate`]: () => ({
          status: 200,
          body: { ...versions[1], isActive: true },
        }),
      },
    );
    await user.click(await screen.findByRole('button', { name: 'Kích hoạt phiên bản 2' }));
    const confirm = screen.getAllByRole('button', { name: 'Kích hoạt phiên bản 2' }).at(-1);
    expect(confirm).toBeDefined();
    if (!confirm) throw new Error('Missing confirmation');
    await user.click(confirm);
    await waitFor(() =>
      expect(server.callsTo(`POST ${path}/versions/${archivedId}/activate`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${path}/versions/${archivedId}/activate`)[0]?.body).toEqual({
      expectedActiveVersionId: legacyId,
    });
    expect(screen.queryByLabelText('Locale')).not.toBeInTheDocument();
  });
});
