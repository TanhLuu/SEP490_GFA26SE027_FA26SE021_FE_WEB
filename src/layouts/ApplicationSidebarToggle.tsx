import type { ReactNode } from 'react';
import { BrandMark, Icon } from '@/shared/ui';
import { ADMIN_FOCUS } from './applicationShellTheme';

/** The same collapse control and compact brand mark for both administration workspaces. */
export function ApplicationSidebarToggle({
  compact,
  onToggle,
  compactBrandMark,
}: {
  compact: boolean;
  onToggle: () => void;
  compactBrandMark?: ReactNode;
}) {
  return compact ? (
    <button
      type="button"
      className={`group/expand relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border-0 bg-transparent text-white transition-colors hover:bg-black/20 motion-reduce:transition-none ${ADMIN_FOCUS}`}
      aria-label="Mở rộng thanh bên"
      title="Mở rộng thanh bên"
      aria-expanded={false}
      aria-controls="application-desktop-sidebar"
      onClick={onToggle}
    >
      <span className="transition-opacity duration-150 group-hover/expand:opacity-0 group-focus-visible/expand:opacity-0 motion-reduce:transition-none">
        {compactBrandMark ?? <BrandMark tone="inverse" compact />}
      </span>
      <Icon
        name="sidebarExpand"
        className="absolute h-5 w-5 stroke-[1.6] opacity-0 transition-opacity duration-150 group-hover/expand:opacity-100 group-focus-visible/expand:opacity-100 motion-reduce:transition-none"
      />
    </button>
  ) : (
    <button
      type="button"
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[9px] border border-white/20 bg-transparent text-(--bc-color-sidebar-foreground) transition-colors hover:bg-black/15 hover:text-white motion-reduce:transition-none ${ADMIN_FOCUS}`}
      aria-label="Thu gọn thanh bên"
      title="Thu gọn thanh bên"
      aria-expanded
      aria-controls="application-desktop-sidebar"
      onClick={onToggle}
    >
      <Icon name="sidebarCollapse" className="h-[18px] w-[18px] stroke-[1.6]" />
    </button>
  );
}
