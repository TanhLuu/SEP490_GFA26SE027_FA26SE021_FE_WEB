import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { TenantSiteProvider } from '@/core/tenantSite/TenantSiteProvider';
import * as siteApi from '@/core/tenantSite/tenantSite';
import { platformApi } from '@/features/platform';
import { AssociationWorkspace } from '@/features/tenant/components/AssociationWorkspace';
import { PortalColorScope } from '@/features/tenant/components/PortalColorScope';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { PublicPagePreview } from '@/features/tenant/pages/ProfileBrandingPages';
import { useRefreshTenantColors } from '@/features/tenant/model/tenantColorContext';
import { useTenantDisplayName, useTenantHomeHref } from '@/features/tenant/model/tenantHome';
import { Button } from '@/shared/ui/Button';
import { FormDialog } from '@/shared/ui/FormDialog';

const portal: siteApi.TenantSite = {
  tenantId: 'portal-a',
  subdomain: 'hoabinh',
  displayName: 'Hiệp hội Hòa Bình',
  shortName: null,
  primaryColor: '#123456',
  secondaryColor: '#BA3636',
};
const baseDomains = ['localhost', 'bizconnect.vn'];

beforeEach(() => {
  vi.spyOn(siteApi, 'fetchTenantSite').mockResolvedValue(portal);
  vi.spyOn(platformApi, 'associationColors').mockImplementation(async (tenantId) => ({
    tenantId,
    displayName: `Hiệp hội ${tenantId}`,
    subdomain: 'other',
    primaryColor: '#663399',
    secondaryColor: '#006600',
  }));
});

function Identity() {
  const name = useTenantDisplayName();
  const href = useTenantHomeHref();
  return <a href={href}>{name ?? 'Đang tải'}</a>;
}

function Page({ tenantId = 'selected-b' }: { tenantId?: string }) {
  return (
    <PortalColorScope>
      <AssociationWorkspace>
        <TenantColorScope tenantId={tenantId}>
          <Identity />
          <Button>Nút chính</Button>
          <Button variant="secondary">Nút phụ</Button>
        </TenantColorScope>
      </AssociationWorkspace>
    </PortalColorScope>
  );
}

function mount(hostname: string) {
  return render(
    <TenantSiteProvider hostname={hostname} baseDomains={baseDomains}>
      <Page />
    </TenantSiteProvider>,
  );
}

function inlineThemeValues(container: HTMLElement) {
  return [document.documentElement, ...container.querySelectorAll<HTMLElement>('[style]')]
    .flatMap((node) => [
      node.style.getPropertyValue('--primary'),
      node.style.getPropertyValue('--secondary'),
      node.style.getPropertyValue('--bc-color-brand-accent'),
      node.style.getPropertyValue('--bc-color-brand-accent-subtle'),
    ])
    .filter(Boolean);
}

test.each(['localhost', 'bizconnect.vn', '127.0.0.1', 'hoabinh.localhost.example.com'])(
  'WEB-THEME-001 main/foreign host %s keeps defaults despite a selected association',
  async (hostname) => {
    const { container } = mount(hostname);
    expect(await screen.findByRole('link', { name: 'Hiệp hội selected-b' })).toHaveAttribute(
      'href',
      expect.stringContaining('other.'),
    );
    expect(siteApi.fetchTenantSite).not.toHaveBeenCalled();
    expect(inlineThemeValues(container)).toEqual([]);
    expect(screen.getByRole('button', { name: 'Nút chính' })).toHaveClass('bg-primary');
    expect(screen.getByRole('button', { name: 'Nút phụ' })).toHaveClass('bg-secondary');
  },
);

test('WEB-THEME-002 resolved subdomain uses host colors, preserving the selected tenant identity', async () => {
  const { container } = mount('hoabinh.localhost');
  await screen.findByRole('link', { name: 'Hiệp hội selected-b' });
  await waitFor(() => expect(inlineThemeValues(container)).toContain('#123456'));
  const values = inlineThemeValues(container);
  expect(values).toContain('#123456');
  expect(values).toContain('#f8ebeb');
  expect(values).not.toContain('#663399');
  expect(
    container
      .querySelector<HTMLElement>('.association-workspace')
      ?.style.getPropertyValue('--primary'),
  ).toBe('#123456');
});

test('WEB-THEME-003 unknown subdomain falls back to default colors', async () => {
  vi.mocked(siteApi.fetchTenantSite).mockRejectedValue(new Error('Not found'));
  const { container } = mount('missing.localhost');
  await screen.findByRole('link', { name: 'Hiệp hội selected-b' });
  expect(siteApi.fetchTenantSite).toHaveBeenCalledWith('missing', expect.any(AbortSignal), 0);
  expect(inlineThemeValues(container)).toEqual([]);
});

test('WEB-THEME-004 changing from a portal to the main host removes colors immediately', async () => {
  const { container, rerender } = mount('hoabinh.localhost');
  await waitFor(() => expect(inlineThemeValues(container)).toContain('#123456'));
  rerender(
    <TenantSiteProvider hostname="localhost" baseDomains={baseDomains}>
      <Page />
    </TenantSiteProvider>,
  );
  expect(inlineThemeValues(container)).toEqual([]);
});

test('WEB-THEME-005 refreshing saved portal branding updates both colors in the workspace', async () => {
  const { container } = mount('hoabinh.localhost');
  await waitFor(() => expect(inlineThemeValues(container)).toContain('#123456'));
  vi.mocked(siteApi.fetchTenantSite).mockResolvedValue({
    ...portal,
    primaryColor: '#224466',
    secondaryColor: '#112233',
  });
  act(() => window.dispatchEvent(new Event('tenant-branding-changed')));
  await waitFor(() => expect(inlineThemeValues(container)).toContain('#224466'));
  expect(inlineThemeValues(container)).not.toContain('#123456');
  expect(inlineThemeValues(container)).not.toContain('#f8ebeb');
});

function DialogPage({ association }: { association: boolean }) {
  const dialog = (
    <FormDialog open title="Sửa thông tin" onClose={() => {}}>
      <Button>Lưu</Button>
    </FormDialog>
  );
  return (
    <PortalColorScope>
      {association ? <AssociationWorkspace>{dialog}</AssociationWorkspace> : dialog}
    </PortalColorScope>
  );
}

test.each([true, false])(
  'WEB-THEME-006 dialogs retain host branding (association workspace=%s)',
  async (association) => {
    const { container } = render(
      <TenantSiteProvider hostname="hoabinh.localhost" baseDomains={baseDomains}>
        <DialogPage association={association} />
      </TenantSiteProvider>,
    );
    await waitFor(() => expect(inlineThemeValues(container)).toContain('#123456'));
    const dialog = screen.getByRole('dialog', { name: 'Sửa thông tin' });
    const themedAncestor = dialog.closest<HTMLElement>('[style*="--primary"]');
    expect(themedAncestor?.style.getPropertyValue('--primary')).toBe('#123456');
    expect(themedAncestor?.style.getPropertyValue('--secondary')).toBe('#f8ebeb');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
  },
);

function ReloadSavedBranding() {
  const refresh = useRefreshTenantColors();
  return <button onClick={() => refresh?.()}>Tải lại nhận diện đã lưu</button>;
}

test('WEB-THEME-009 saved public-page preview updates without coloring the main-host workspace', async () => {
  const { container } = render(
    <TenantSiteProvider hostname="localhost" baseDomains={baseDomains}>
      <PortalColorScope>
        <AssociationWorkspace>
          <TenantColorScope tenantId="selected-b">
            <Button>Nút quản trị</Button>
            <ReloadSavedBranding />
            <PublicPagePreview />
          </TenantColorScope>
        </AssociationWorkspace>
      </PortalColorScope>
    </TenantSiteProvider>,
  );
  const preview = screen.getByRole('region', { name: 'Xem trước màu trang giới thiệu' });
  await waitFor(() => expect(preview.style.getPropertyValue('--primary')).toBe('#663399'));
  expect(preview.style.getPropertyValue('--secondary')).toBe('#e6f0e6');

  vi.mocked(platformApi.associationColors).mockResolvedValue({
    tenantId: 'selected-b',
    primaryColor: '#224466',
    secondaryColor: '#BA3636',
    displayName: 'Hiệp hội selected-b',
    subdomain: 'other',
  });
  await userEvent.click(screen.getByRole('button', { name: 'Tải lại nhận diện đã lưu' }));
  await waitFor(() => expect(preview.style.getPropertyValue('--primary')).toBe('#224466'));
  expect(preview.style.getPropertyValue('--secondary')).toBe('#f8ebeb');
  expect(document.documentElement.style.getPropertyValue('--primary')).toBe('');
  expect(
    container
      .querySelector<HTMLElement>('.association-workspace')
      ?.style.getPropertyValue('--primary'),
  ).toBe('');
  expect(
    screen.getByRole('button', { name: 'Nút quản trị' }).closest('[style*="--primary"]'),
  ).toBeNull();
  expect(siteApi.fetchTenantSite).not.toHaveBeenCalled();
});
