import { fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { ApplicationShell } from '@/layouts/ApplicationShell';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { PageHeader } from '@/shared/ui/PageHeader';
import { DetailHeader } from '@/shared/ui/DetailHeader';
import { PageActionBar, PageActionBarOutlet, PageActionBarScope } from '@/shared/ui/PageActionBar';
import { EditorLayout, EditorPage } from '@/features/community/components/EditorLayout';

vi.mock('@/core/auth', () => ({
  useAuth: () => ({ account: { displayName: 'Quản trị' } }),
  useAuthSession: () => ({ logout: vi.fn() }),
}));
vi.mock('@/features/tenant', () => ({ useTenantHomeHref: () => '/' }));
vi.mock('@/features/directory', () => ({
  DisplayNamesProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/features/notification', () => ({
  areaRootOf: () => '/admin',
  useUnreadNotifications: () => 0,
  NotificationBell: () => null,
}));

test.each(['/admin', '/association'])(
  '%s places one title bar outside the scroll area and replaces it on navigation',
  (area) => {
    const { container } = render(
      <MemoryRouter initialEntries={[`${area}/record`]}>
        <Routes>
          <Route element={<ApplicationShell areaLabel="Quản trị" tone="admin" notice="Lưu ý" />}>
            <Route
              path={`${area}/record`}
              element={
                <ManagementWorkspace category="Hồ sơ" header={<PageHeader title="Bùi Đức An" />}>
                  <Link to={`${area}/next`}>Trang tiếp</Link>
                </ManagementWorkspace>
              }
            />
            <Route
              path={`${area}/next`}
              element={
                <DetailHeader back={{ to: `${area}/record`, label: 'Quay lại' }} title="Vai trò" />
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    const main = screen.getByRole('main');
    const outlet = container.querySelector('.page-action-bar-outlet');
    if (!(outlet instanceof HTMLElement)) throw new Error('Missing shell action bar outlet');
    expect(outlet.nextElementSibling).toBe(main);
    expect(
      within(outlet as HTMLElement).getByRole('heading', { name: 'Bùi Đức An' }),
    ).toBeVisible();
    expect(within(main).queryByRole('heading', { name: 'Bùi Đức An' })).toBeNull();
    expect(within(main).getByText('Lưu ý')).toBeVisible();
    expect(outlet.querySelectorAll('.page-action-bar')).toHaveLength(1);
    fireEvent.click(screen.getByRole('link', { name: 'Trang tiếp' }));
    expect(screen.queryByRole('heading', { name: 'Bùi Đức An' })).toBeNull();
    expect(within(outlet as HTMLElement).getByRole('heading', { name: 'Vai trò' })).toBeVisible();
    expect(outlet.querySelectorAll('.page-action-bar')).toHaveLength(1);
  },
);

test('editor actions submit their own form after moving outside its DOM subtree', () => {
  const submit = vi.fn((event: React.FormEvent<HTMLFormElement>) => event.preventDefault());
  render(
    <MemoryRouter>
      <PageActionBarScope enabled>
        <PageActionBarOutlet />
        <main>
          <EditorPage title="Viết bài mới" backTo="/association/news" backLabel="tin tức">
            <form id="article-form" onSubmit={submit}>
              <EditorLayout
                actions={
                  <button type="submit" form="article-form">
                    Lưu bản nháp
                  </button>
                }
                main={<input name="title" aria-label="Tiêu đề" defaultValue="Bài mới" />}
                side={<p>Ảnh bìa</p>}
              />
            </form>
          </EditorPage>
        </main>
      </PageActionBarScope>
    </MemoryRouter>,
  );
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Lưu bản nháp' });
  expect(button.closest('form')).toBeNull();
  expect(button.form).toBe(screen.getByRole('textbox').closest('form'));
  fireEvent.click(button);
  expect(submit).toHaveBeenCalledOnce();
  expect(screen.getAllByRole('heading', { name: 'Viết bài mới' })).toHaveLength(1);
});

test('other application areas keep headings inline', () => {
  render(
    <PageActionBarScope enabled={false}>
      <PageActionBarOutlet />
      <main>
        <PageActionBar>
          <PageHeader title="Doanh nghiệp" />
        </PageActionBar>
      </main>
    </PageActionBarScope>,
  );
  expect(
    within(screen.getByRole('main')).getByRole('heading', { name: 'Doanh nghiệp' }),
  ).toBeVisible();
  expect(document.querySelector('.page-action-bar-outlet')).toBeNull();
});
