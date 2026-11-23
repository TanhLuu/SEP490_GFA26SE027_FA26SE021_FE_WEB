import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { ApplicationDetailPage } from '@/features/membership/pages/ApplicationDetailPage';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      role: 'ASSOCIATION_ADMIN',
      scopeType: 'TENANT',
      scopeId: 'tenant-a',
      permissions: [],
    },
  }),
}));
vi.mock('@/features/membership/api/membershipApi', () => ({
  applicationApi: {
    get: mocks.get,
    act: vi.fn(),
    viewApprovedDocument: vi.fn(),
    downloadApprovedDocument: vi.fn(),
  },
}));
vi.mock('@/features/tenant', () => ({
  TenantColorScope: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/features/support', () => ({ ReportSupportProblem: () => null }));

function mount() {
  render(
    <MemoryRouter initialEntries={['/association/membership-applications/app-1']}>
      <Routes>
        <Route
          path="/association/membership-applications/:id"
          element={<ApplicationDetailPage association />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

const company = {
  companyId: 'c-1',
  legalName: 'TanhBiz',
  displayName: 'Biz1710',
  status: 'ACTIVE',
};

test('a withdrawn request shows who asked but no dossier and no decision', async () => {
  mocks.get.mockResolvedValue({
    application: {
      applicationId: 'app-1',
      tenantId: 'tenant-a',
      companyId: 'c-1',
      status: 'WITHDRAWN',
      submittedAt: '2026-11-15T03:00:00Z',
      reviewedAt: '2026-11-15T04:00:00Z',
      version: 3,
    },
    company: { ...company, taxId: '' },
    approvedBusinessRegistration: null,
  });

  mount();

  expect(await screen.findByRole('heading', { name: 'Biz1710' })).toBeInTheDocument();
  expect(screen.getByText(/không còn được chia sẻ với hiệp hội/)).toBeInTheDocument();
  expect(screen.getByText('Ngày rút')).toBeInTheDocument();
  expect(screen.queryByText('Giấy tờ đã được Super Admin duyệt')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Chấp nhận gia nhập' })).not.toBeInTheDocument();
});

test('a submitted request puts the decision at the top of the page', async () => {
  mocks.get.mockResolvedValue({
    application: {
      applicationId: 'app-1',
      tenantId: 'tenant-a',
      companyId: 'c-1',
      status: 'SUBMITTED',
      submittedAt: '2026-11-15T03:00:00Z',
      version: 2,
    },
    company: { ...company, taxId: '0123456789' },
    approvedBusinessRegistration: {
      status: 'APPROVED',
      reviewedAt: '2026-10-17T03:00:00Z',
      documents: [{ documentId: 'd-1', fileName: 'gpkd.png', documentTypeName: 'Giấy chứng nhận' }],
    },
  });

  mount();

  expect(await screen.findByRole('button', { name: 'Chấp nhận gia nhập' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Từ chối gia nhập' })).toBeInTheDocument();
  expect(screen.getByText('Giấy chứng nhận')).toBeInTheDocument();
});
