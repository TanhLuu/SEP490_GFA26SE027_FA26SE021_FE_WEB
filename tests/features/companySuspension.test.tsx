import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const companyId = '11111111-1111-4111-8111-111111111111';

function open(status: string) {
  installIamServer({
    ...signedInHandlers({ roles: ['BUSINESS_OWNER'] }),
    [`GET /company-membership/api/companies/${companyId}`]: () => ({
      status: 200,
      body: {
        company: {
          companyId,
          displayName: 'Minh Phát',
          legalName: 'Công ty Minh Phát',
          taxId: '0123456789',
          status,
          statusReason: status === 'SUSPENDED' ? 'Hồ sơ sai sự thật' : null,
          version: 3,
        },
        industries: [],
      },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp('/business/company', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: companyId,
    },
  });
}

it('tells a suspended owner why and offers no profile changes, while the profile stays readable', async () => {
  open('SUSPENDED');
  expect(
    await screen.findByText(
      /Doanh nghiệp đang bị quản trị nền tảng đình chỉ với lý do: Hồ sơ sai sự thật/,
    ),
  ).toBeVisible();
  expect(await screen.findByText('0123456789')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Sửa thông tin' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Chỉnh sửa ngành nghề' })).toBeDisabled();
});

it('shows no suspension notice for an active company', async () => {
  open('ACTIVE');
  expect(await screen.findByText('0123456789')).toBeVisible();
  expect(screen.queryByText(/đang bị quản trị nền tảng đình chỉ/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sửa thông tin' })).toBeEnabled();
});
