import { useLocation } from 'react-router';
import { associationNavCounts } from '@/features/associationHome';
import { MutationAvailabilityProvider } from '@/core/permissions/MutationAvailability';
import {
  useAssociationAvailability,
  staffCanOpen,
  tenantPaths,
  useTenantDisplayName,
  useTenantHomeHref,
  useTenantId,
  TenantColorScope,
  AssociationWorkspace,
  AssociationSuspensionStatus,
  ExpiredPackageNotice,
  useTenantLogoUrl,
} from '@/features/tenant';
import { accessRoleLabel, useAuth } from '@/core/auth';
import { LegalRequestNotice } from '@/features/platform';
import { PageTitleShownContext } from '@/shared/ui';
import { useBodyClass } from '@/shared/hooks/useBodyClass';
import { activeSelection } from '../shellNavigation';
import { ApplicationShell, type AreaNavGroup } from '../ApplicationShell';
import { ApplicationTreeNavigation } from '../ApplicationTreeNavigation';
import { useNavCounts, withNavCounts } from '../navCounts';
import type { ReactNode } from 'react';
import { BrandImage } from '@/shared/ui/BrandImage';
import { initials } from '@/shared/utils/initials';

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
    items: [
      { to: '/association/memberships', label: 'Danh sách hội viên' },
      {
        to: '/association/memberships?tab=applications',
        label: 'Hồ sơ gia nhập',
        activePaths: ['/association/membership-applications'],
      },
      { to: '/association/memberships?tab=invitations', label: 'Lời mời' },
    ],
  },
  {
    label: 'Gói hội viên',
    icon: 'sparkles',
    section: 'Vận hành',
    items: [
      { to: '/association/membership-packages', label: 'Gói hội viên' },
      { to: '/association/membership-packages?tab=promotions', label: 'Khuyến mãi' },
      { to: '/association/membership-packages?tab=reminders', label: 'Nhắc gia hạn' },
    ],
  },
  {
    label: 'Cộng đồng',
    icon: 'events',
    section: 'Vận hành',
    items: [
      { to: '/association/community/content', label: 'Tin tức' },
      { to: '/association/community/notices', label: 'Thông báo từ hiệp hội' },
      { to: '/association/community/surveys', label: 'Khảo sát' },
      { to: '/association/community/voting', label: 'Biểu quyết' },
      { to: '/association/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Phân tích hội viên',
    icon: 'compass',
    section: 'Vận hành',
    items: [{ to: '/association/insights/engagement', label: 'Phân tích hội viên' }],
  },
  {
    label: 'Hiệp hội',
    icon: 'association',
    section: 'Thiết lập',
    items: [
      { to: tenantPaths.profile, label: 'Hồ sơ & trang giới thiệu' },
      { to: tenantPaths.legalDocuments, label: 'Hồ sơ pháp lý' },
      { to: tenantPaths.settings, label: 'Tính năng & tài liệu AI' },
      { to: '/association/access/staff', label: 'Nhân sự' },
      { to: '/association/access/staff?tab=roles', label: 'Vai trò & quyền' },
      {
        to: '/association/subscription',
        label: 'Gói nền tảng',
        activePaths: ['/association/billing/subscription-invoices'],
      },
    ],
  },
  {
    label: 'Hóa đơn & Thanh toán',
    icon: 'payments',
    section: 'Thiết lập',
    items: [
      {
        to: '/association/billing',
        label: 'Hóa đơn thu phí',
        activePaths: ['/association/billing/invoices'],
      },
      { to: '/association/billing?tab=receiving', label: 'Tài khoản nhận tiền' },
    ],
  },
  {
    label: 'Hỗ trợ',
    icon: 'help',
    section: 'Thiết lập',
    items: [
      { to: tenantPaths.support, label: 'Gửi yêu cầu' },
      { to: `${tenantPaths.support}?tab=sent`, label: 'Yêu cầu đã gửi' },
      {
        to: `${tenantPaths.support}?tab=received`,
        label: 'Yêu cầu từ doanh nghiệp',
        activePaths: ['/association/support/inbox'],
      },
    ],
  },
  {
    label: 'Nhật ký hoạt động',
    icon: 'shield',
    section: 'Giám sát',
    items: [{ to: '/association/insights/audit', label: 'Nhật ký hoạt động' }],
  },
];

/** Sidebar count loaders for the menu paths shown (newline-separated); none until the tenant is known. */
function visibleNavCounts(tenantId: string | null | undefined, admin: boolean, paths: string) {
  if (!tenantId) return {};
  const shown = new Set(paths.split('\n'));
  return Object.fromEntries(
    Object.entries(associationNavCounts(tenantId, admin)).filter(([to]) => shown.has(to)),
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
  // A suspended association can still ask for help, send the documents that would restore it and renew its package.
  // Its event pages decide action by action (useCommunityAuthority).
  const supportOrAccount =
    location.pathname.startsWith('/association/support') ||
    location.pathname.startsWith('/association/legal-documents') ||
    location.pathname.startsWith('/association/subscription') ||
    location.pathname === '/account' ||
    location.pathname.startsWith('/account/');
  const navigation =
    accessContext.status === 'resolved' && accessContext.role === 'CUSTOM'
      ? NAVIGATION.map((group) => ({
          ...group,
          items: group.items.filter((item) => staffCanOpen(item.to, accessContext.permissions)),
        })).filter((group) => group.items.length > 0)
      : NAVIGATION;
  // Counts only for the items this person can open (staff never load the admin's own queues).
  const resolved = accessContext.status === 'resolved';
  const admin = resolved && accessContext.role === 'ASSOCIATION_ADMIN';
  const visiblePaths = navigation.flatMap((group) => group.items.map((item) => item.to)).join('\n');
  const countTenant = resolved ? tenantId : null;
  const counts = useNavCounts(
    visibleNavCounts(countTenant, admin, visiblePaths),
    `${countTenant ?? ''}|${admin}|${visiblePaths}`,
  );
  return (
    <AssociationWorkspace>
      <MutationAvailabilityProvider blocked={suspended && !supportOrAccount}>
        <TenantColorScope tenantId={tenantId}>
          <AssociationShell
            navigation={withNavCounts(navigation, counts)}
            suspended={suspended}
            suspensionReason={availability.data?.reason}
            notice={
              tenantId ? (
                <ExpiredPackageNotice
                  tenantId={tenantId}
                  onPackagePage={location.pathname.startsWith(tenantPaths.subscription)}
                />
              ) : null
            }
            // The legal request sits in the top bar next to the public-page link; not on the page where it is answered,
            // nor while suspended (that status already leads to the legal documents).
            legalRequest={
              !tenantId ||
              accessContext.status !== 'resolved' ||
              accessContext.role !== 'ASSOCIATION_ADMIN' ||
              suspended ||
              location.pathname.startsWith('/association/legal-documents') ? null : (
                <LegalRequestNotice tenantId={tenantId} />
              )
            }
          />
        </TenantColorScope>
      </MutationAvailabilityProvider>
    </AssociationWorkspace>
  );
}

/**
 * Main-host administration uses the platform theme, the association's identity and its public-page link.
 */
function AssociationShell({
  navigation,
  legalRequest,
  suspended,
  suspensionReason,
  notice,
}: {
  navigation: readonly AreaNavGroup[];
  legalRequest: ReactNode;
  suspended: boolean;
  suspensionReason?: string | null;
  notice: ReactNode;
}) {
  // Same presentation as the Super Admin area: surfaces, type, controls, tables and colours.
  useBodyClass('aa-theme-active');
  useBodyClass('admin-console-active');
  const { pathname, search } = useLocation();
  // A page reached straight from the menu is already named by the menu and the top bar.
  const selected = activeSelection(navigation, pathname, search);
  const titleShown = selected?.item.to.split('?')[0] === pathname;
  const name = useTenantDisplayName();
  const roleLabel = accessRoleLabel(useAuth().accessContext);
  const logoUrl = useTenantLogoUrl();
  const homeHref = useTenantHomeHref();
  const status = suspended ? 'Hiệp hội tạm đình chỉ' : 'Hiệp hội đang hoạt động';
  return (
    <PageTitleShownContext value={titleShown}>
      <div className="aa-theme admin-console" data-theme="light">
        <ApplicationShell
          areaLabel="Hiệp hội"
          tone="admin"
          navigation={navigation}
          notice={notice}
          headerActions={
            suspended ? <AssociationSuspensionStatus reason={suspensionReason} /> : legalRequest
          }
          publicLink={{ href: homeHref, label: 'Xem trang giới thiệu' }}
          homeLinkHref="/"
          identity={null}
          accountAvatar={
            <BrandImage
              src={logoUrl}
              authenticated
              alt={`Logo ${name ?? 'hiệp hội'}`}
              className="h-full w-full object-contain"
              fallback={
                <span className="text-sm font-bold text-(--bc-color-sidebar-brand)">
                  {initials(name ?? 'Hiệp hội') || 'HH'}
                </span>
              }
            />
          }
          renderSidebarNavigation={({ compact, onExpand, onNavigate }) => (
            <ApplicationTreeNavigation
              areaLabel="Hiệp hội"
              navigation={navigation}
              compact={compact}
              onExpand={onExpand}
              onNavigate={onNavigate}
            />
          )}
          accountCaption={
            <span
              className="inline-flex max-w-full items-center gap-1.5 align-top"
              title={`${roleLabel ? `${roleLabel} · ` : ''}${name ?? 'Hiệp hội của bạn'} · ${status}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${suspended ? 'bg-amber-500' : 'bg-emerald-500'}`}
              />
              <span className="truncate">
                {roleLabel ? <span className="font-semibold">{roleLabel}</span> : null}
                {roleLabel ? ' · ' : null}
                {name ?? 'Hiệp hội của bạn'}
              </span>
              <span className="sr-only"> · {status}</span>
            </span>
          }
        />
      </div>
    </PageTitleShownContext>
  );
}
