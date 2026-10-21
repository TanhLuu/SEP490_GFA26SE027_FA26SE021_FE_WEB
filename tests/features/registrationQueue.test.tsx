import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const queuePath = '/company-membership/api/admin/business-registrations';
const directoryPath = '/company-membership/api/admin/companies';
const pending = ['SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO'];
let server: ReturnType<typeof installIamServer>;

beforeEach(() => {
  server = installIamServer({
    ...signedInHandlers(),
    ['GET ' + queuePath]: ({ query }) => {
      const status = query.get('status');
      const selected = status ? pending.filter((value) => value === status) : pending;
      return {
        status: 200,
        body: {
          items: selected.map((value, index) => ({
            registrationId: 'registration-' + index,
            displayName: 'Hồ sơ ' + value,
            legalName: 'Hồ sơ ' + value,
            status: value,
            submittedAt: '2026-10-19T00:00:00Z',
          })),
          total: selected.length,
        },
      };
    },
    ['GET ' + directoryPath]: () => ({
      status: 200,
      body: {
        items: [
          { companyId: 'approved', displayName: 'Doanh nghiệp đã xác minh', status: 'ACTIVE' },
        ],
        total: 1,
      },
    }),
  });
});

function openQueue() {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp('/admin/companies?tab=registrations', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    },
  });
}

it('only offers pending review states and keeps approved companies in their own tab', async () => {
  const { user } = openQueue();
  await screen.findByRole('link', { name: 'Hồ sơ SUBMITTED' });
  const filter = screen.getByRole('combobox', { name: 'Trạng thái hồ sơ:' });
  expect(
    within(filter)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value')),
  ).toEqual(['', ...pending]);
  expect(
    server
      .callsTo('GET ' + queuePath)
      .at(-1)
      ?.query.get('status'),
  ).toBeNull();
  expect(screen.queryByRole('link', { name: 'Doanh nghiệp đã xác minh' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: 'Doanh nghiệp đã duyệt' }));
  expect(await screen.findByRole('link', { name: 'Doanh nghiệp đã xác minh' })).toBeInTheDocument();
  expect(server.callsTo('GET ' + directoryPath)).toHaveLength(1);
  expect(screen.queryByRole('link', { name: 'Hồ sơ SUBMITTED' })).not.toBeInTheDocument();
});

it('filters each pending state and clears back to the pending queue', async () => {
  const { user } = openQueue();
  await screen.findByRole('link', { name: 'Hồ sơ SUBMITTED' });
  const filter = screen.getByRole('combobox', { name: 'Trạng thái hồ sơ:' });
  for (const status of pending) {
    await user.selectOptions(filter, status);
    await waitFor(() =>
      expect(
        server
          .callsTo('GET ' + queuePath)
          .at(-1)
          ?.query.get('status'),
      ).toBe(status),
    );
    expect(await screen.findByRole('link', { name: 'Hồ sơ ' + status })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Hồ sơ / })).toHaveLength(1);
  }
  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
  await screen.findByRole('link', { name: 'Hồ sơ SUBMITTED' });
  expect(screen.getAllByRole('link', { name: /^Hồ sơ / })).toHaveLength(3);
  expect(
    server
      .callsTo('GET ' + queuePath)
      .at(-1)
      ?.query.get('status'),
  ).toBeNull();
});

it('explains an empty pending queue without showing approved records or review actions', async () => {
  server.on('GET ' + queuePath, () => ({ status: 200, body: { items: [], total: 0 } }));
  openQueue();
  expect(await screen.findByText('Không có hồ sơ chờ xử lý')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Xem xét hồ sơ' })).not.toBeInTheDocument();
});
