import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeAll, expect, test } from 'vitest';
import { ApplicationTreeNavigation } from '@/layouts/ApplicationTreeNavigation';
import { withNavCounts } from '@/layouts/navCounts';
import type { AreaNavGroup } from '@/layouts/ApplicationShell';

// jsdom has no layout: the menu scrolls its current item into view.
beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});

const NAVIGATION: AreaNavGroup[] = [
  {
    label: 'Hiệp hội',
    icon: 'association',
    items: [
      { to: '/admin/tenants', label: 'Danh sách hiệp hội' },
      { to: '/admin/association-verifications', label: 'Hồ sơ pháp lý' },
      { to: '/admin/association-change-requests', label: 'Thay đổi thông tin' },
    ],
  },
  { label: 'Yêu cầu hỗ trợ', icon: 'help', items: [{ to: '/admin/support', label: 'Hỗ trợ' }] },
];

function mount(path: string, counts: Record<string, number | boolean>, compact = false) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ApplicationTreeNavigation
        areaLabel="Quản trị"
        navigation={withNavCounts(NAVIGATION, counts)}
        compact={compact}
        onExpand={() => undefined}
      />
    </MemoryRouter>,
  );
}

const counts = {
  '/admin/association-verifications': 2,
  '/admin/association-change-requests': 1,
  '/admin/tenants': 0,
  '/admin/support': 4,
};

test('an open group shows each item its own count; zero shows nothing', () => {
  mount('/admin/tenants', counts);

  expect(screen.getByRole('link', { name: 'Hồ sơ pháp lý, 2 đang chờ' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Thay đổi thông tin, 1 đang chờ' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Danh sách hiệp hội' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Yêu cầu hỗ trợ, 4 đang chờ' })).toBeInTheDocument();
});

test('a closed group carries the sum of its items', () => {
  mount('/admin/support', counts);

  expect(screen.getByRole('button', { name: 'Hiệp hội, 3 đang chờ' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('attention without a number is a dot named for assistive technology', () => {
  mount('/admin/tenants', { '/admin/association-verifications': true });

  expect(screen.getByRole('link', { name: 'Hồ sơ pháp lý, cần xử lý' })).toBeInTheDocument();
});
