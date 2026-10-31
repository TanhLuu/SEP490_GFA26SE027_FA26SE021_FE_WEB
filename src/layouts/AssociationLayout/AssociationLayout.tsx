import { Moon, Sun } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { MutationAvailabilityProvider } from '@/core/permissions/MutationAvailability';
import { useAssociationAvailability } from '@/features/tenant/model/useAssociationAvailability';
import { useAuth } from '@/core/auth';
import { usePortalTenant } from '@/core/tenantSite';
import { Alert } from '@/shared/ui';
import { staffCanOpen } from '@/features/tenant/model/staffAccess';
import {
  tenantPaths,
  useTenantDisplayName,
  useTenantHomeHref,
  useTenantId,
} from '@/features/tenant';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { AssociationThemeProvider } from '@/features/tenant/components/AssociationThemeProvider';
import { useAssociationTheme } from '@/features/tenant/components/AssociationThemeContext';
import { ApplicationShell, type AreaNavGroup } from '../ApplicationShell';
import type { ReactNode } from 'react';

/** ASSOCIATION_ADMIN area navigation (presentation only; services authorize every request). */
const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Tổng quan',
    icon: 'layout',
    items: [{ to: tenantPaths.home, label: 'Tổng quan', end: true }],
  },
  {
    label: 'Hội viên',
    icon: 'members',
    section: 'Vận hành',
    items: [{ to: '/association/memberships', label: 'Hội viên' }],
  },
  {
    label: 'Gói hội viên',
    icon: 'sparkles',
    section: 'Vận hành',
    items: [{ to: '/association/membership-packages', label: 'Gói hội viên' }],
  },
  {
    label: 'Cộng đồng',
    icon: 'events',
    section: 'Vận hành',
    items: [
      { to: '/association/community/content', label: 'Tin tức' },
      { to: '/association/community/surveys', label: 'Khảo sát' },
      { to: '/association/community/voting', label: 'Biểu quyết' },
      { to: '/association/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Báo cáo',
    icon: 'compass',
    section: 'Vận hành',
    items: [
      { to: '/association/insights/engagement', label: 'Gợi ý chăm sóc hội viên' },
      { to: '/association/insights/audit', label: 'Lịch sử hoạt động' },
    ],
  },
  {
    label: 'Hiệp hội',
    icon: 'association',
    section: 'Thiết lập',
    items: [
      { to: tenantPaths.profile, label: 'Hồ sơ & trang giới thiệu' },
      { to: tenantPaths.legalDocuments, label: 'Hồ sơ pháp lý' },
      { to: tenantPaths.settings, label: 'Cấu hình' },
      {
        to: '/association/access/staff',
        label: 'Nhân sự & phân quyền',
        activePaths: ['/association/access/roles'],
      },
    ],
  },
  {
    label: 'Phí & thanh toán',
    icon: 'payments',
    section: 'Thiết lập',
    items: [
      {
        to: '/association/billing',
        label: 'Phí & thanh toán',
        activePaths: ['/association/subscription', '/association/usage'],
      },
    ],
  },
  {
    label: 'Hỗ trợ',
    icon: 'help',
    section: 'Thiết lập',
    items: [{ to: tenantPaths.support, label: 'Hỗ trợ' }],
  },
];

/** Theme toggle button rendered in the header bar — reads context set by AssociationThemeProvider. */
function AssociationThemeToggle() {
  const { theme, toggleTheme } = useAssociationTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Chuyển sang giao diện ${theme === 'dark' ? 'sáng' : 'tối'}`}
      aria-pressed={theme === 'dark'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-fg-secondary transition-colors hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * ASSOCIATION_ADMIN application area (`/association/*`). Every section operates the tenant IAM
 * resolved for the session; services still check live permission and tenant state per request.
 */
export function AssociationLayout() {
  const { accessContext } = useAuth();
  const tenantId = useTenantId();
  const availability = useAssociationAvailability(tenantId);
  const location = useLocation();
  const suspended = availability.data?.status === 'SUSPENDED';
  // A suspended association can still ask for help and send the documents that would restore it.
  const supportOrAccount =
    location.pathname.startsWith('/association/support') ||
    location.pathname.startsWith('/association/legal-documents') ||
    location.pathname === '/account' ||
    location.pathname.startsWith('/account/');
  const navigation =
    accessContext.status === 'resolved' && accessContext.role === 'CUSTOM'
      ? NAVIGATION.map((group) => ({
          ...group,
          items: group.items.filter((item) => staffCanOpen(item.to, accessContext.permissions)),
        })).filter((group) => group.items.length > 0)
      : NAVIGATION;
  // Opened through another association's portal: say so, never switch the signed-in scope.
  const portal = usePortalTenant();
  const notice =
    portal && tenantId && portal.tenantId.toLowerCase() !== tenantId.toLowerCase() ? (
      <Alert tone="warning">
        Bạn đang mở cổng của {portal.displayName}, nhưng tài khoản này quản trị một hiệp hội khác.
        Dữ liệu bên dưới là của hiệp hội của bạn.
      </Alert>
    ) : null;
  return (
    <AssociationThemeProvider>
      <MutationAvailabilityProvider blocked={suspended && !supportOrAccount}>
        <TenantColorScope tenantId={tenantId}>
          <AssociationShell
            navigation={navigation}
            suspended={suspended}
            notice={
              <>
                {notice}
                {suspended ? (
                  <Alert tone="warning">
                    Hiệp hội đang tạm đình chỉ
                    {availability.data?.reason ? `: ${availability.data.reason}` : ''}. Bạn vẫn xem
                    được thông tin, hóa đơn và{' '}
                    <Link className="underline" to="/association/support">
                      gửi hỗ trợ
                    </Link>
                    .
                  </Alert>
                ) : null}
              </>
            }
          />
        </TenantColorScope>
      </MutationAvailabilityProvider>
    </AssociationThemeProvider>
  );
}

/**
 * The Association Admin shell inside the association's color scope: its sidebar takes the chosen
 * brand color, shows the association's identity and links to its public page.
 */
function AssociationShell({
  navigation,
  notice,
  suspended,
}: {
  navigation: readonly AreaNavGroup[];
  notice: ReactNode;
  suspended: boolean;
}) {
  const name = useTenantDisplayName();
  const homeHref = useTenantHomeHref();
  const monogram = (name ?? 'Hiệp hội')
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word))
    .slice(-2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
  return (
    <ApplicationShell
      areaLabel="Hiệp hội"
      tone="brand"
      navigation={navigation}
      headerActions={<AssociationThemeToggle />}
      notice={notice}
      publicLink={{ href: homeHref, label: 'Xem trang giới thiệu' }}
      identity={
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-3">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/30 font-serif text-lg text-white"
          >
            {monogram || 'HH'}
          </span>
          <div className="min-w-0">
            <p className="line-clamp-2 text-body font-semibold leading-snug text-white">
              {name ?? 'Hiệp hội của bạn'}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-caption text-white/70">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${suspended ? 'bg-amber-500' : 'bg-emerald-500'}`}
              />
              {suspended ? 'Hiệp hội tạm đình chỉ' : 'Hiệp hội đang hoạt động'}
            </p>
          </div>
        </div>
      }
    />
  );
}
