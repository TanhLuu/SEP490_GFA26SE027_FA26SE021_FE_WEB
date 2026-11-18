import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { adminCompanyApi } from '@/features/company/api/companyApi';
import { VerificationQueue } from '@/features/company/components/VerificationQueue';
import type { Row } from '@/shared/types/records';

function deferred() {
  let resolve!: (value: Row) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Row>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function page(name: string, total = 41): Row {
  return {
    items: [
      {
        caseId: name,
        companyDisplayName: name,
        kind: 'CHANGE_REQUEST',
        status: 'SUBMITTED',
      },
    ],
    total,
  };
}

function renderQueue() {
  return render(
    <MemoryRouter initialEntries={['/admin/companies?tab=verification']}>
      <VerificationQueue />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.spyOn(adminCompanyApi, 'cases').mockResolvedValue(page('An Bình'));
});

test('verification filters keep the table, summary and totals visible while loading', async () => {
  const next = deferred();
  renderQueue();
  await screen.findByText('An Bình');
  const table = screen.getByRole('table');
  const summary = screen.getByText(/hồ sơ chờ duyệt trong/);
  const pagination = screen.getByRole('navigation', { name: 'Phân trang' });
  const originalTotals = pagination.textContent;
  vi.mocked(adminCompanyApi.cases).mockReturnValueOnce(next.promise);

  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái' }), 'APPROVED');

  expect(screen.getByText('An Bình')).toBeVisible();
  expect(screen.getByRole('table')).toBe(table);
  expect(summary).toBeVisible();
  expect(pagination.textContent).toBe(originalTotals);
  expect(screen.queryByText('Đang xử lý…')).not.toBeInTheDocument();
  expect(within(pagination).getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Xem & duyệt An Bình' })).toBeDisabled();

  await act(async () => next.resolve(page('Bình Minh', 1)));
  expect(await screen.findByText('Bình Minh')).toBeVisible();
  expect(screen.queryByText('An Bình')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xem & duyệt Bình Minh' })).toBeEnabled();
});

test('rapid filter changes cancel old requests and ignore late results', async () => {
  const first = deferred();
  const latest = deferred();
  renderQueue();
  await screen.findByText('An Bình');
  vi.mocked(adminCompanyApi.cases)
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(latest.promise);
  const status = screen.getByRole('combobox', { name: 'Trạng thái' });
  await userEvent.selectOptions(status, 'APPROVED');
  const firstSignal = vi.mocked(adminCompanyApi.cases).mock.calls[1]?.[1];
  await userEvent.selectOptions(status, 'REJECTED');
  expect(firstSignal?.aborted).toBe(true);
  expect(screen.getByText('An Bình')).toBeVisible();
  await act(async () => latest.resolve(page('Kết quả mới nhất')));
  await screen.findByText('Kết quả mới nhất');
  await act(async () => first.resolve(page('Kết quả cũ')));
  expect(screen.queryByText('Kết quả cũ')).not.toBeInTheDocument();
  expect(screen.getByText('Kết quả mới nhất')).toBeVisible();
});

test('failed filters show an error and recover on the next filter before showing an empty result', async () => {
  const failed = deferred();
  renderQueue();
  await screen.findByText('An Bình');
  vi.mocked(adminCompanyApi.cases).mockReturnValueOnce(failed.promise);
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái' }), 'APPROVED');
  await act(async () => failed.reject(new AppError({ category: 'network' })));
  await screen.findByText('Chưa thực hiện được thao tác. Vui lòng thử lại.');
  expect(screen.queryByText('Không có hồ sơ phù hợp')).not.toBeInTheDocument();
  const empty = deferred();
  vi.mocked(adminCompanyApi.cases).mockReturnValueOnce(empty.promise);
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái' }), 'REJECTED');
  expect(screen.queryByText('Không có hồ sơ phù hợp')).not.toBeInTheDocument();
  await act(async () => empty.resolve({ items: [], total: 0 }));
  expect(await screen.findByText('Không có hồ sơ phù hợp')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Tải lại dữ liệu' })).not.toBeInTheDocument();
  await waitFor(() => expect(adminCompanyApi.cases).toHaveBeenCalledTimes(3));
});
