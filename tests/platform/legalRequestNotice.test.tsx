import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { LegalRequestButton, LegalRequestNotice } from '@/features/platform';
import type { AssociationLegalView } from '@/features/platform/model/legalVerification';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/features/platform/api/legalApi', async (original) => {
  const actual = await original<typeof import('@/features/platform/api/legalApi')>();
  return { ...actual, legalApi: { ...actual.legalApi, get: mocks.get } };
});

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});

function requested(): AssociationLegalView {
  return {
    tenantId: 'tenant-a',
    tenantName: 'Hiệp hội A',
    tenantStatus: 'ACTIVE',
    verifiedAt: null,
    canPurchase: true,
    current: {
      verification: {
        verificationId: 'ver-1',
        tenantId: 'tenant-a',
        kind: 'REVERIFICATION',
        status: 'NEED_MORE_INFO',
        requestedDocumentTypes: ['CHARTER'],
        reason: 'Điều lệ đã thay đổi.',
        dueAt: '2030-12-29T08:00:00Z',
        severity: 'SUSPEND',
        suspendedByCase: false,
        decisionReason: null,
        submittedAt: null,
        decidedAt: null,
        createdAt: '2030-12-01T08:00:00Z',
        updatedAt: '2030-12-01T08:00:00Z',
        version: 1,
      },
      documents: [],
      history: [],
      overdue: false,
    },
    checklist: [],
    previous: [],
    submittedDocuments: [],
  };
}

// The shell shows its actions in two top bars (phone and desktop): the button twice, the dialog once.
function mount(tenantId: string | null = 'tenant-a') {
  return render(
    <MemoryRouter>
      <LegalRequestNotice tenantId={tenantId}>
        <header aria-label="Thanh trên điện thoại">
          <LegalRequestButton />
        </header>
        <header aria-label="Thanh trên máy tính">
          <LegalRequestButton />
        </header>
      </LegalRequestNotice>
    </MemoryRouter>,
  );
}

test('the legal request opens one dialog however many bars show its button', async () => {
  mocks.get.mockResolvedValue(requested());
  mount();

  expect(await screen.findByRole('dialog', { name: 'Cần bổ sung hồ sơ pháp lý' })).toBeVisible();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: /Nền tảng yêu cầu hiệp hội bổ sung/ })).toHaveLength(
    2,
  );
  expect(mocks.get).toHaveBeenCalledTimes(1);

  await userEvent.click(screen.getByRole('button', { name: 'Để sau' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getAllByRole('button', { name: /Nền tảng yêu cầu hiệp hội bổ sung/ })).toHaveLength(
    2,
  );
});

test('nothing is read or shown without a tenant to check', () => {
  mount(null);

  expect(mocks.get).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
