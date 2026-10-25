import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { registerAuthBridge } from '@/core/api';
import { AssociationMembersPage } from '@/features/membership/pages/AssociationMembersPage';
import {
  AdminCompaniesPage,
  AdminCompanyDetailPage,
} from '@/features/company/pages/AdminCompaniesPage';
import { installIamServer } from '../mocks/iamServer';
const tenant = '22222222-2222-4222-8222-222222222222';
const member = '33333333-3333-4333-8333-333333333333';
const second = '44444444-4444-4444-8444-444444444444';
const company = '55555555-5555-4555-8555-555555555555';
const registration = '66666666-6666-4666-8666-666666666666';
const document = '77777777-7777-4777-8777-777777777777';
const base = `/company-membership/api/association/tenants/${tenant}`;
const admin = '/company-membership/api/admin';
vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      scopeType: 'TENANT',
      scopeId: '22222222-2222-4222-8222-222222222222',
      role: 'ASSOCIATION_ADMIN',
    },
  }),
}));
const profile = (name = 'Doanh nghiệp A', taxId = '0123456789') => ({
  companyId: company,
  displayName: name,
  legalName: name,
  taxId,
  status: 'ACTIVE',
  address: 'Địa chỉ doanh nghiệp',
  industries: [{ name: 'Logistics' }],
});
const memberData = (id = member) => ({
  membershipId: id,
  companyId: company,
  companyName: id === member ? 'Doanh nghiệp A' : 'Doanh nghiệp B',
  packageName: 'Gói hội viên',
  tenantId: tenant,
  status: 'ACTIVE',
  startsAt: '2026-10-01T00:00:00Z',
  endsAt: '2026-11-01T00:00:00Z',
  createdAt: '2026-01-01T00:00:00Z',
  version: 3,
});
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  registerAuthBridge({
    getAccessToken: () => 'synthetic-preview-test',
    refreshAccessToken: async () => null,
    onAuthenticationLost: () => {},
  });
  server = installIamServer({
    [`GET ${base}/memberships`]: () => ({
      status: 200,
      body: { items: [memberData(), memberData(second)], total: 2 },
    }),
    [`GET ${base}/membership-applications`]: () => ({
      status: 200,
      body: {
        items: [
          {
            applicationId: registration,
            companyId: company,
            companyName: 'Doanh nghiệp A',
            status: 'SUBMITTED',
            submittedAt: '2026-10-01T00:00:00Z',
          },
        ],
        total: 1,
      },
    }),
    [`GET ${base}/membership-invitations`]: () => ({ status: 200, body: { items: [], total: 0 } }),
    [`GET ${base}/memberships/${member}`]: () => ({ status: 200, body: memberData() }),
    [`GET ${base}/memberships/${second}`]: () => ({ status: 200, body: memberData(second) }),
    [`GET ${base}/memberships/${member}/profile`]: () => ({
      status: 200,
      body: {
        company: profile(),
        accounts: [],
        registration: {
          status: 'APPROVED',
          documents: [{ documentId: document, fileName: 'Giấy đăng ký.pdf' }],
        },
      },
    }),
    [`GET ${base}/memberships/${second}/profile`]: () => ({
      status: 200,
      body: {
        company: profile('Doanh nghiệp B', '0987654321'),
        accounts: [],
        registration: { status: 'APPROVED', documents: [] },
      },
    }),
    [`GET ${base}/membership-applications/${registration}`]: () => ({
      status: 200,
      body: {
        application: {
          applicationId: registration,
          status: 'SUBMITTED',
          submittedAt: '2026-10-01T00:00:00Z',
        },
        company: profile(),
        approvedBusinessRegistration: {
          status: 'APPROVED',
          documents: [{ documentId: document, fileName: 'Giấy đăng ký.pdf' }],
        },
      },
    }),
    [`GET ${admin}/companies`]: () => ({
      status: 200,
      body: {
        items: [{ ...profile(), verifiedAt: '2026-01-01T00:00:00Z', activeMemberships: 1 }],
        total: 1,
      },
    }),
    [`GET ${admin}/companies/${company}`]: () => ({
      status: 200,
      body: {
        profile: { company: { ...profile(), verifiedAt: '2026-01-01T00:00:00Z' }, industries: [] },
        registrationId: registration,
        memberships: [],
      },
    }),
    [`GET ${admin}/business-registrations`]: () => ({
      status: 200,
      body: {
        items: [
          {
            registrationId: registration,
            displayName: 'Doanh nghiệp A',
            taxId: '0123456789',
            status: 'SUBMITTED',
          },
          { registrationId: second, displayName: 'Doanh nghiệp B', status: 'UNDER_REVIEW' },
        ],
        total: 2,
      },
    }),
    [`GET ${admin}/business-registrations/${registration}`]: () => ({
      status: 200,
      body: {
        company: profile(),
        registration: {
          registrationId: registration,
          status: 'SUBMITTED',
          submittedAt: '2026-10-01T00:00:00Z',
        },
      },
    }),
    [`GET ${admin}/business-registrations/${second}`]: () => ({
      status: 403,
      body: { code: 'FORBIDDEN' },
    }),
    [`GET ${admin}/business-registrations/${registration}/documents`]: () => ({
      status: 200,
      body: [{ documentId: document, fileName: 'Giấy đăng ký.pdf' }],
    }),
  });
});
function open(association = false, tab = '') {
  return render(
    <MemoryRouter
      initialEntries={[association ? `/association/memberships${tab}` : `/admin/companies${tab}`]}
    >
      {association ? (
        <AssociationMembersPage />
      ) : (
        <Routes>
          <Route path="/admin/companies" element={<AdminCompaniesPage />} />
          <Route path="/admin/companies/:companyId" element={<AdminCompanyDetailPage />} />
          <Route path="/admin/companies/registrations/:id" element={<AdminCompanyDetailPage />} />
        </Routes>
      )}
    </MemoryRouter>,
  );
}
it('AA previews and switches member records without leaving the list, then restores focus on close', async () => {
  const user = userEvent.setup();
  open(true);
  const trigger = await screen.findByRole('button', { name: 'Doanh nghiệp A' });
  await user.click(trigger);
  let panel = await screen.findByRole('region', { name: 'Hồ sơ hội viên' });
  expect(await within(panel).findByText('0123456789')).toBeInTheDocument();
  expect(within(panel).getByText('Gói hội viên')).toBeInTheDocument();
  expect(within(panel).getByText('Giấy đăng ký.pdf')).toBeInTheDocument();
  expect(within(panel).getByRole('link', { name: 'Quản lý hội viên' })).toHaveAttribute(
    'href',
    `/association/memberships/${member}`,
  );
  expect(screen.getByRole('table', { name: 'Hội viên' })).toBeInTheDocument();
  const other = screen.getByRole('button', { name: 'Doanh nghiệp B' });
  await user.click(other);
  panel = await screen.findByRole('region', { name: 'Hồ sơ hội viên' });
  expect(await within(panel).findByText('0987654321')).toBeInTheDocument();
  expect(within(panel).queryByText('0123456789')).not.toBeInTheDocument();
  await user.click(within(panel).getByRole('button', { name: 'Đóng hồ sơ chi tiết' }));
  expect(screen.queryByRole('region', { name: 'Hồ sơ hội viên' })).not.toBeInTheDocument();
  expect(other).toHaveFocus();
  expect(server.requests.filter((r) => r.path.includes('/admin/'))).toHaveLength(0);
});
it('AA application preview uses the authorized approved-document route and clears on tab change', async () => {
  open(true, '?tab=applications');
  fireEvent.click(await screen.findByRole('button', { name: 'Doanh nghiệp A' }));
  const panel = await screen.findByRole('region', { name: 'Hồ sơ gia nhập' });
  await within(panel).findByText('Giấy đăng ký.pdf');
  fireEvent.click(within(panel).getByRole('button', { name: 'Xem hồ sơ' }));
  await waitFor(() =>
    expect(
      server.callsTo(
        `GET ${base}/membership-applications/${registration}/approved-business-documents/${document}/view`,
      ),
    ).toHaveLength(1),
  );
  // Closing the document viewer preserves the selected record; changing tabs discards it.
  fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
  fireEvent.click(screen.getByRole('tab', { name: /^Hội viên/ }));
  expect(screen.queryByRole('region', { name: 'Hồ sơ gia nhập' })).not.toBeInTheDocument();
});
it('SA opens the private company detail and its registration documents without using public endpoints', async () => {
  open();
  const link = await screen.findByRole('link', { name: 'Doanh nghiệp A' });
  expect(link).toHaveAttribute('href', `/admin/companies/${company}`);
  expect(server.callsTo(`GET ${admin}/companies/${company}`)).toHaveLength(0);
  fireEvent.click(link);
  expect(
    await screen.findByRole('heading', { name: 'Doanh nghiệp A', level: 1 }),
  ).toBeInTheDocument();
  expect((await screen.findAllByText('0123456789')).length).toBeGreaterThan(0);
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Hiệp hội tham gia & Đăng ký' }));
  expect(await screen.findByText('Giấy đăng ký.pdf')).toBeInTheDocument();
  expect(server.callsTo(`GET ${admin}/companies/${company}`)).toHaveLength(1);
  expect(server.requests.filter((r) => r.path.includes('/public-profile'))).toHaveLength(0);
  fireEvent.click(screen.getByRole('link', { name: 'Danh sách doanh nghiệp' }));
  expect(await screen.findByRole('table')).toBeInTheDocument();
});
it('SA returns to the registration queue and does not retain private data when the next detail is denied', async () => {
  open(false, '?tab=registrations');
  const first = await screen.findByRole('link', { name: 'Doanh nghiệp A' });
  expect(first).toHaveAttribute('href', `/admin/companies/registrations/${registration}`);
  fireEvent.click(first);
  await screen.findAllByText('0123456789');
  fireEvent.click(screen.getByRole('link', { name: 'Hồ sơ đăng ký' }));
  expect(await screen.findByRole('table')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('link', { name: 'Doanh nghiệp B' }));
  await waitFor(() =>
    expect(server.callsTo(`GET ${admin}/business-registrations/${second}`)).toHaveLength(1),
  );
  expect(screen.queryByText('0123456789')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Doanh nghiệp A' })).not.toBeInTheDocument();
  expect(screen.queryByText('Giấy đăng ký.pdf')).not.toBeInTheDocument();
});

it('AA sends an invitation without a proposed package and never fetches package options', async () => {
  server.on(`GET ${base}/company-lookup`, () => ({
    status: 200,
    body: { items: [{ companyId: company, displayName: 'Doanh nghiệp A' }], total: 1 },
  }));
  server.on(`POST ${base}/membership-invitations`, () => ({
    status: 201,
    body: {
      invitation: { invitationId: member, companyId: company, status: 'PENDING' },
      effectiveStatus: 'PENDING',
    },
  }));
  const user = userEvent.setup();
  open(true, '?tab=invitations');
  await user.click(screen.getByRole('button', { name: 'Mời doanh nghiệp' }));
  const dialog = await screen.findByRole('dialog', { name: 'Mời doanh nghiệp' });
  expect(within(dialog).queryByLabelText('Gói đề xuất')).not.toBeInTheDocument();
  await user.type(within(dialog).getByRole('combobox', { name: 'Doanh nghiệp' }), 'Doanh nghiệp');
  await user.click(await within(dialog).findByRole('button', { name: 'Doanh nghiệp A' }));
  await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }));
  await waitFor(() =>
    expect(server.callsTo(`POST ${base}/membership-invitations`)).toHaveLength(1),
  );
  expect(server.callsTo(`POST ${base}/membership-invitations`)[0]?.body).toEqual({
    clientRequestId: expect.any(String),
    companyId: company,
    expiresAt: null,
  });
  expect(server.callsTo(`GET ${base}/membership-packages`)).toHaveLength(0);
});
