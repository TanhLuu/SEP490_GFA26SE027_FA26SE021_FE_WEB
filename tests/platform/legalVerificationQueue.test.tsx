import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { legalApi, type LegalQueueItem } from '@/features/platform';
import { LegalVerificationQueuePage } from '@/features/platformAdmin/pages/LegalVerificationQueuePage';

it('pages the combined legal queue and resets the page on filter and size changes', async () => {
  const user = userEvent.setup();
  const rows = Array.from({ length: 21 }, (_, i): LegalQueueItem => ({
    verificationId: String(i),
    tenantId: String(i),
    tenantName: 'Hội ' + (i + 1),
    tenantStatus: 'ACTIVE',
    kind: 'INITIAL',
    status: i === 20 ? 'APPROVED' : 'SUBMITTED',
    submittedAt: null,
    dueAt: null,
    overdue: false,
    documentCount: 1,
    updatedAt: '2026-12-10T00:00:00Z',
  }));
  const queue = vi
    .spyOn(legalApi, 'queue')
    .mockImplementation(async ({ status, page, pageSize }) => {
      const matches = status === 'ALL' ? rows : [];
      return {
        items: matches.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        totalCount: matches.length,
        totalPages: Math.ceil(matches.length / pageSize),
      };
    });
  render(
    <MemoryRouter initialEntries={['/admin/association-verifications']}>
      <LegalVerificationQueuePage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('21 bản ghi')).toBeVisible();
  expect(queue).toHaveBeenCalledTimes(1);
  expect(queue.mock.calls[0]?.[0]).toEqual({ status: 'ALL', page: 1, pageSize: 20 });
  expect(screen.queryByText('Hội 21')).toBeNull();
  await user.click(screen.getByLabelText('Trang sau'));
  expect(await screen.findByText('Hội 21')).toBeVisible();
  expect(screen.queryByText('Hội 1')).toBeNull();
  await user.selectOptions(screen.getByLabelText('Số dòng mỗi trang'), '30');
  expect(await screen.findByText('Hội 1')).toBeVisible();
  expect(await screen.findByText('Hội 21')).toBeVisible();
  await user.selectOptions(screen.getByLabelText('Số dòng mỗi trang'), '20');
  await user.click(screen.getByLabelText('Trang sau'));
  await screen.findByText('Trang 2/2');
  await user.click(screen.getByRole('button', { name: 'Bị từ chối' }));
  expect(await screen.findByText('0 bản ghi')).toBeVisible();
  expect(screen.getByLabelText('Trang trước')).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Tất cả' }));
  expect(await screen.findByText('Hội 1')).toBeVisible();
});
