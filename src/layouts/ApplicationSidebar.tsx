import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { useTenantHomeHref } from '@/features/tenant';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { BrandMark, Button, Icon } from '@/shared/ui';
import { type ToneClasses, LIGHT, BRAND, FOCUS } from './applicationShellTheme';
import type { AreaNavGroup } from './ApplicationShell';
import { matchLength } from './shellNavigation';

export function SidebarNav({
  navigation,
  areaLabel,
  tone,
  onNavigate,
  compact = false,
}: {
  navigation: readonly AreaNavGroup[];
  areaLabel: string;
  tone: ToneClasses;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const { pathname } = useLocation();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (label: string, isGroupActive: boolean) => {
    setOpenGroups((prev) => {
      const current = prev[label] ?? isGroupActive;
      return { ...prev, [label]: !current };
    });
  };

  return (
    <nav
      aria-label={`Điều hướng ${areaLabel}`}
      className={`application-navigation flex-1 min-h-0 space-y-1 overflow-y-auto px-3 py-4 ${tone === BRAND ? 'no-scrollbar' : ''}`}
    >
      {navigation.map((group, index) => {
        const isGroupActive = group.items.some((item) => matchLength(item, pathname) >= 0);
        const isOpen = openGroups[group.label] ?? isGroupActive;
        const first = group.items[0];
        if (!first) return null;
        const heading =
          group.section && group.section !== navigation[index - 1]?.section ? (
            <p
              className={`${compact ? 'sr-only' : 'application-navigation-section px-3 pb-1.5 pt-4 text-[0.6875rem] font-semibold uppercase tracking-[0.14em]'} ${tone.section}`}
            >
              {group.section}
            </p>
          ) : null;

        // Group with single item: direct link
        if (group.items.length === 1) {
          const active = matchLength(first, pathname) >= 0;
          return (
            <div key={group.label} className="application-navigation-group">
              {heading}
              <Link
                to={first.to}
                title={compact ? group.label : undefined}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={[
                  `flex items-center ${compact ? 'justify-center px-2' : 'gap-3 px-3'} rounded-xl py-2.5 text-body transition-colors duration-200`,
                  FOCUS,
                  active ? tone.itemActive : tone.item,
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={`h-[1.125rem] w-[1.125rem] shrink-0 ${active ? tone.iconActive : tone.icon}`}
                  />
                )}
                <span className={compact ? 'sr-only' : 'truncate'}>{group.label}</span>
              </Link>
            </div>
          );
        }

        // Group with multiple sub-items: top link + toggle button + sub-links
        return (
          <div key={group.label} className="application-navigation-group space-y-0.5">
            {heading}
            <div className="application-navigation-row flex items-center justify-between rounded-xl transition-colors">
              <Link
                to={first.to}
                title={compact ? group.label : undefined}
                onClick={onNavigate}
                className={[
                  `flex min-w-0 flex-1 items-center ${compact ? 'justify-center px-2' : 'gap-3 px-3'} rounded-xl py-2.5 text-body transition-colors duration-200`,
                  FOCUS,
                  isGroupActive ? tone.groupActive : tone.item,
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={`h-[1.125rem] w-[1.125rem] shrink-0 ${isGroupActive && tone === LIGHT ? tone.iconActive : tone.icon}`}
                  />
                )}
                <span className={compact ? 'sr-only' : 'truncate'}>{group.label}</span>
              </Link>
              <button
                type="button"
                onClick={() => toggleGroup(group.label, isGroupActive)}
                aria-label={`Mở rộng ${group.label}`}
                aria-expanded={isOpen}
                className={`mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${compact ? 'hidden' : ''} ${tone.toggle} ${FOCUS}`}
              >
                <span
                  className={`inline-flex transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                >
                  <Icon name="chevron" className="h-4 w-4" />
                </span>
              </button>
            </div>

            {/* Height animates open and closed; closed links leave the tab order. */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${compact ? 'hidden' : ''} ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
            >
              <div className="overflow-hidden" inert={!isOpen}>
                <ul className={`ml-[1.3rem] space-y-0.5 border-l py-1 pl-3 ${tone.subRail}`}>
                  {group.items.map((item) => {
                    const active = matchLength(item, pathname) >= 0;
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          title={compact ? item.label : undefined}
                          onClick={onNavigate}
                          aria-current={active ? 'page' : undefined}
                          className={[
                            'block rounded-lg px-3 py-1.5 text-body transition-colors duration-200',
                            FOCUS,
                            active ? tone.subItemActive : tone.subItem,
                          ].join(' ')}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function SidebarFooter({
  onNavigate,
  areaLabel,
  tone,
  sidebarControl,
  compact = false,
  homeLinkHref,
}: {
  onNavigate?: () => void;
  areaLabel: string;
  tone: ToneClasses;
  sidebarControl?: ReactNode;
  compact?: boolean;
  homeLinkHref?: string;
}) {
  const tenantHomeHref = useTenantHomeHref();
  const homeHref = homeLinkHref ?? tenantHomeHref;
  const session = useAuthSession();
  const { account } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
    navigate('/', { replace: true });
  }

  const isAccountActive = pathname.startsWith(accountPaths.home);
  const logoutButton = (
    <Button
      variant="ghost"
      loading={signingOut}
      onClick={() => void signOut()}
      aria-label="Đăng xuất"
      title={compact ? 'Đăng xuất' : undefined}
      className={`application-sidebar-logout w-full ${compact ? 'justify-center px-0' : 'justify-start'} ${tone.signOut}`}
    >
      {signingOut ? null : <Icon name="logout" className="h-4 w-4" />}
      <span className={compact ? 'sr-only' : ''}>Đăng xuất</span>
    </Button>
  );

  return (
    <div className={`application-sidebar-footer shrink-0 border-t p-3 ${tone.divider}`}>
      <nav aria-label="Tài khoản" className="space-y-1">
        <Link
          to={homeHref}
          title={compact ? 'Về Trang chủ' : undefined}
          onClick={onNavigate}
          className={`flex items-center ${compact ? 'justify-center px-0' : 'gap-3 px-3'} rounded-xl py-2 text-body font-medium transition-colors ${tone.footerLink} ${FOCUS}`}
        >
          <Icon name="home" className={`h-4 w-4 ${tone.icon}`} />
          <span className={compact ? 'sr-only' : ''}>Về Trang chủ</span>
        </Link>
        <Link
          to={accountPaths.home}
          title={compact ? account?.displayName || 'Tài khoản' : undefined}
          onClick={onNavigate}
          aria-current={isAccountActive ? 'page' : undefined}
          className={[
            'flex items-center gap-3 rounded-xl p-2 text-body font-medium transition-colors',
            compact ? 'justify-center px-0' : '',
            FOCUS,
            isAccountActive ? tone.itemActive : tone.footerLink,
          ].join(' ')}
        >
          <span
            className={`application-sidebar-avatar inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill ${tone.avatar}`}
          >
            <Icon name="user" className="h-4 w-4" />
          </span>
          <div className={compact ? 'sr-only' : 'min-w-0 flex-1'}>
            <p
              className={`truncate text-body font-semibold leading-tight ${isAccountActive ? '' : tone.name}`}
            >
              {account?.displayName || 'Tài khoản'}
            </p>
            <p
              className={`mt-0.5 truncate text-caption font-medium leading-tight ${isAccountActive ? '' : tone.caption}`}
            >
              {areaLabel}
            </p>
          </div>
        </Link>
        <div
          className={`application-sidebar-actions flex items-center gap-1 ${compact ? 'flex-col' : ''}`}
        >
          {logoutButton}
          {sidebarControl}
        </div>
      </nav>
    </div>
  );
}

export function SidebarHeader({
  areaLabel,
  tone,
  identity,
  brand,
  brandMark,
  compactBrandMark,
  compact,
  sidebarControl,
}: {
  areaLabel: string;
  tone: ToneClasses;
  identity?: ReactNode;
  brand: boolean;
  brandMark?: ReactNode;
  compactBrandMark?: ReactNode;
  compact: boolean;
  sidebarControl?: ReactNode;
}) {
  const renderedBrandMark = compact
    ? (compactBrandMark ?? <BrandMark tone={brand ? 'inverse' : 'default'} compact />)
    : (brandMark ?? <BrandMark tone={brand ? 'inverse' : 'default'} />);
  return (
    <div
      className={`application-sidebar-header flex shrink-0 flex-col gap-3 border-b ${compact ? 'px-1' : 'px-4'} py-4 ${tone.divider}`}
    >
      <div
        className={`flex w-full items-center ${compact ? 'justify-center gap-1' : 'justify-between gap-2'}`}
      >
        <Link
          to={APP_ENTRY_PATH}
          className={`inline-flex ${compact ? 'self-center' : 'self-start'} rounded-md ${FOCUS}`}
          aria-label={`BizConnect — ${areaLabel}`}
        >
          {renderedBrandMark}
        </Link>
        {sidebarControl}
      </div>
      {!compact &&
        (identity !== undefined ? (
          identity
        ) : (
          <div className="flex items-center">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
              <span className="truncate">{areaLabel}</span>
            </span>
          </div>
        ))}
    </div>
  );
}
