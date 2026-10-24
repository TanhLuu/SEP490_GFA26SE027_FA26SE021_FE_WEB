import { useLayoutEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ApplicationShell, type AreaNavGroup as ShellNavGroup } from '../ApplicationShell';
import { Icon } from '@/shared/ui';
import { SuperAdminBrand } from './SuperAdminBrand';

export interface AreaNavGroup extends ShellNavGroup {
  category?: string;
}

export interface SuperAdminShellProps {
  areaLabel: string;
  navigation: readonly AreaNavGroup[];
  notice?: ReactNode;
}

/** Shared workspace presentation; authentication, notifications and routes stay in ApplicationShell. */
export function SuperAdminShell({ areaLabel, navigation, notice }: SuperAdminShellProps) {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const content = document.getElementById('main-content');
    if (content) content.scrollTop = 0;
  }, [pathname]);

  return (
    <div className="sa-theme">
      <ApplicationShell
        areaLabel={areaLabel}
        tone="brand"
        brandMark={<SuperAdminBrand />}
        compactBrandMark={<SuperAdminBrand compact />}
        navigation={navigation.map((group) => ({ ...group, section: group.category }))}
        notice={notice}
        identity={
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
              <Icon name="shield" className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-body font-semibold text-white">Quản trị nền tảng</p>
              <p className="mt-0.5 text-caption text-white/65">Không gian Super Admin</p>
            </div>
          </div>
        }
      />
    </div>
  );
}
