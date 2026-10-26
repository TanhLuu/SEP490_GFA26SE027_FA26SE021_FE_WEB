import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { SupportCreateForm } from '@/features/platform/components/SupportCreateForm';
import { supportRoutingApi } from '@/features/platform/api/supportRoutingApi';
import { platformApi } from '@/features/platform/api/platformApi';
import {
  reportProblemHref,
  supportActionHref,
  type SupportOpenAction,
} from '@/features/platform/model/supportRouting';
import type { SupportRequest } from '@/features/platform/model/contracts';

const tenant = '11111111-1111-4111-8111-111111111111';
const membership = '22222222-2222-4222-8222-222222222222';
const owner = { kind: 'company' as const, id: '33333333-3333-4333-8333-333333333333' };
afterEach(() => vi.restoreAllMocks());

function setup() {
  vi.spyOn(supportRoutingApi, 'options').mockResolvedValue([
    {
      code: 'MEMBERSHIP_RENEWAL',
      label: 'Gia hạn hội viên',
      channel: 'BUSINESS_TO_AA',
      objectType: 'MEMBERSHIP',
    },
    {
      code: 'ACCOUNT_ACCESS',
      label: 'Tài khoản và đăng nhập',
      channel: 'BUSINESS_TO_SA',
      objectType: 'ACCOUNT',
    },
  ]);
  vi.spyOn(platformApi, 'companySupportRecipients').mockResolvedValue([
    { tenantId: tenant, displayName: 'Hiệp hội A' },
  ]);
  vi.spyOn(supportRoutingApi, 'targets').mockResolvedValue({
    items: [{ id: membership, label: 'Hồ sơ hội viên đang gặp vấn đề' }],
    page: 1,
    hasMore: false,
  });
  const create = vi
    .spyOn(platformApi, 'createCompanySupportRequest')
    .mockResolvedValue({ supportRequestId: 'created' } as SupportRequest);
  render(
    <MemoryRouter
      initialEntries={[
        `/business/support?issue=MEMBERSHIP_RENEWAL&associationId=${tenant}&relatedId=${membership}`,
      ]}
    >
      <SupportCreateForm
        owner={owner}
        requestPath={(id) => `/business/support/${id}`}
        onCreated={vi.fn()}
      />
    </MemoryRouter>,
  );
  return create;
}

it('sends a membership issue and the selected record only to the responsible association', async () => {
  const create = setup();
  await screen.findByRole('option', { name: 'Hiệp hội A' });
  fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: 'Chưa gia hạn' } });
  fireEvent.change(screen.getByLabelText(/Mô tả/), { target: { value: 'Đã đóng hội phí' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(create).toHaveBeenCalled());
  expect(create.mock.calls[0]?.[1]).toMatchObject({
    category: 'MEMBERSHIP_RENEWAL',
    recipientTenantId: tenant,
    relatedObjectId: membership,
  });
});

it('changing to a platform category clears the old association and membership reference', async () => {
  const create = setup();
  await screen.findByRole('option', { name: 'Hiệp hội A' });
  fireEvent.change(screen.getByLabelText(/Loại vấn đề/), { target: { value: 'ACCOUNT_ACCESS' } });
  expect(screen.queryByLabelText(/Hiệp hội chịu trách nhiệm/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: 'Tài khoản bị khóa' } });
  fireEvent.change(screen.getByLabelText(/Mô tả/), { target: { value: 'Cần kiểm tra tài khoản' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(create).toHaveBeenCalled());
  expect(create.mock.calls[0]?.[1]).toMatchObject({
    category: 'ACCOUNT_ACCESS',
    recipientTenantId: null,
    relatedObjectId: null,
  });
});

it('keeps membership navigation out of SA and platform navigation out of AA', () => {
  const memberAction: SupportOpenAction = {
    code: 'ASSOCIATION_MEMBERSHIP',
    label: 'Mở hồ sơ',
    objectId: membership,
    tenantId: tenant,
  };
  expect(supportActionHref(memberAction, 'BUSINESS_TO_AA', 'AA')).toBe(
    `/association/memberships/${membership}`,
  );
  expect(supportActionHref(memberAction, 'BUSINESS_TO_AA', 'SA')).toBeNull();
  expect(supportActionHref(memberAction, 'BUSINESS_TO_SA', 'SA')).toBeNull();
  expect(
    supportActionHref(
      { ...memberAction, code: 'ADMIN_COMPANY_REGISTRATION' },
      'BUSINESS_TO_SA',
      'SA',
    ),
  ).toBe(`/admin/companies/${membership}?tab=associations#registration`);
  expect(
    supportActionHref({ ...memberAction, code: 'ADMIN_INVOICE' }, 'BUSINESS_TO_AA', 'AA'),
  ).toBeNull();
  expect(
    supportActionHref({ ...memberAction, code: 'ADMIN_INVOICE' }, 'BUSINESS_TO_SA', 'SA'),
  ).toBeNull();
});

it('report links carry only the selected context and remove source query parameters', () => {
  const href = reportProblemHref(
    'business',
    'MEMBERSHIP_RENEWAL',
    membership,
    tenant,
    '/business/memberships/member?private=value',
  );
  const query = new URL(href, 'https://app.test').searchParams;
  expect(query.get('issue')).toBe('MEMBERSHIP_RENEWAL');
  expect(query.get('associationId')).toBe(tenant);
  expect(query.get('source')).toBe('/business/memberships/member');
  expect(href).not.toContain('private');
});
