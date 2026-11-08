import type { KeyboardEvent } from 'react';
import { Icon, type IconName } from '@/shared/ui';

export type TenantDetailTab = 'overview' | 'billing' | 'features' | 'legal' | 'changes' | 'history';

export interface TenantDetailTabItem {
  id: TenantDetailTab;
  label: string;
  icon?: IconName;
  /** Shown as a badge when greater than zero. */
  count?: number;
}

/** Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern). */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
  if (current < 0) return;
  event.preventDefault();
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next]?.focus();
  tabs[next]?.click();
}

/** Tab bar of the association detail page; the panel is `sa-tenant-tab-panel`. */
export function TenantDetailTabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: readonly TenantDetailTabItem[];
  active: TenantDetailTab;
  onSelect: (tab: TenantDetailTab) => void;
}) {
  return (
    <div
      className="flex flex-nowrap gap-1 overflow-x-auto border-b border-border"
      role="tablist"
      aria-label="Thông tin hiệp hội"
      onKeyDown={moveFocus}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`sa-tenant-${tab.id}-tab`}
          aria-controls="sa-tenant-tab-panel"
          tabIndex={active === tab.id ? 0 : -1}
          aria-selected={active === tab.id}
          onClick={() => onSelect(tab.id)}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
            active === tab.id
              ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
              : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
          }`}
        >
          {tab.icon ? <Icon name={tab.icon} className="h-4 w-4" /> : null}
          <span>{tab.label}</span>
          {tab.count ? (
            <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-fg">
              {tab.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
