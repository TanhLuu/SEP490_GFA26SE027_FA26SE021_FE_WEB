import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
import { BenefitDefinitionsPage } from '@/features/membership/pages/BenefitDefinitionsPage';

const base = '/company-membership/api/admin/membership-benefit-definitions';
const definition = {
  code: 'B2B_CONNECTION_REQUEST',
  name: 'Yêu cầu kết nối B2B',
  description: 'Số yêu cầu kết nối mới trong tháng.',
  unit: 'lượt',
  measureKind: 'COUNTER',
  resetPeriod: 'MONTH',
  defaultWhenUnset: 'UNLIMITED',
  enforcedBy: 'b2b-networking-service',
  status: 'ACTIVE',
  displayOrder: 10,
  version: 0,
  restrictingPackages: 3,
  restrictingAssociations: 2,
  recordedUses: 1250,
};
let current = definition;
beforeEach(() => {
  current = definition;
  mock.request.mockReset();
  mock.request.mockImplementation(
    async (path: string, options?: { method?: string; body?: Record<string, unknown> }) => {
      if (options?.method === 'PUT' || options?.method === 'POST') {
        const status = path.endsWith('/deactivate')
          ? 'INACTIVE'
          : path.endsWith('/activate')
            ? 'ACTIVE'
            : current.status;
        current = {
          ...current,
          ...(options.method === 'PUT' ? options.body : {}),
          status,
          version: current.version + 1,
        };
        return current;
      }
      return [current];
    },
  );
});

it('presents counting rules in Vietnamese with their impact and never offers to edit them', async () => {
  render(<BenefitDefinitionsPage />);
  const heading = await screen.findByRole('heading', { name: 'Yêu cầu kết nối B2B' });
  const card = heading.closest('li') as HTMLElement;
  expect(within(card).getByText('Đếm số lần sử dụng')).toBeVisible();
  expect(within(card).getByText('Đặt lại đầu mỗi tháng')).toBeVisible();
  expect(within(card).getByText('Kết nối B2B')).toBeVisible();
  expect(within(card).getByText(/3 gói của 2 hiệp hội/)).toBeVisible();
  expect(within(card).getByText('Được dùng, không giới hạn')).toBeVisible();
  expect(screen.queryByRole('button', { name: /Thêm quyền lợi/ })).not.toBeInTheDocument();
  await userEvent.click(within(card).getByRole('button', { name: 'Sửa hiển thị' }));
  const form = screen.getByRole('form', { name: 'Sửa Yêu cầu kết nối B2B' });
  expect(
    within(form).queryByLabelText(/Cách đếm|Chu kỳ|Dịch vụ|Mã|hạn mức/),
  ).not.toBeInTheDocument();
  expect(within(form).queryByRole('combobox')).not.toBeInTheDocument();
});

it('saves only presentation fields with the current version', async () => {
  const user = userEvent.setup();
  render(<BenefitDefinitionsPage />);
  await user.click(await screen.findByRole('button', { name: 'Sửa hiển thị' }));
  const name = screen.getByLabelText(/Tên quyền lợi/);
  await user.clear(name);
  await user.type(name, 'Lượt kết nối');
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(await screen.findByRole('heading', { name: 'Lượt kết nối' })).toBeVisible();
  const put = mock.request.mock.calls.find(([, o]) => o?.method === 'PUT');
  expect(put?.[0]).toBe(`${base}/B2B_CONNECTION_REQUEST`);
  expect(put?.[1].body).toEqual({
    version: 0,
    name: 'Lượt kết nối',
    description: 'Số yêu cầu kết nối mới trong tháng.',
    unit: 'lượt',
    displayOrder: 10,
  });
});

it('stops and resumes offering a benefit after confirmation', async () => {
  const user = userEvent.setup();
  render(<BenefitDefinitionsPage />);
  await user.click(await screen.findByRole('button', { name: 'Ngừng bán' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ngừng bán' }));
  await user.click(await screen.findByRole('button', { name: 'Mở bán lại' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mở bán lại' }));
  const card = (await screen.findByRole('heading', { name: 'Yêu cầu kết nối B2B' })).closest(
    'li',
  ) as HTMLElement;
  expect(await within(card).findByText('Đang mở bán')).toBeVisible();
  const posts = mock.request.mock.calls.filter(([, o]) => o?.method === 'POST');
  expect(posts.map(([path]) => String(path).split('/').at(-1))).toEqual(['deactivate', 'activate']);
  expect(posts.map(([, o]) => o.body)).toEqual([{ version: 0 }, { version: 1 }]);
});
