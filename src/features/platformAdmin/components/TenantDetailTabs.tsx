import type { KeyboardEvent } from 'react';
import type { IconName } from '@/shared/ui';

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
  // Segmented control: one rounded track, the chosen section raised on white. The `!` utilities
  // override the SA underline-tab rules that every other tablist keeps.
  return (
    <div
      className="flex w-fit max-w-full flex-wrap gap-1! rounded-[12px]! border! border-border! bg-subtle! p-1!"
      role="tablist"
      aria-label="Thông tin hiệp hội"
      onKeyDown={moveFocus}
    >
      {tabs.map((tab) => {
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`sa-tenant-${tab.id}-tab`}
            aria-controls="sa-tenant-tab-panel"
            tabIndex={selected ? 0 : -1}
            aria-selected={selected}
            onClick={() => onSelect(tab.id)}
            className={`flex min-h-9! shrink-0 items-center gap-1.5 rounded-[9px]! border-0! px-3.5! py-0! text-sm whitespace-nowrap transition-colors ${
              selected
                ? 'bg-surface! font-semibold text-fg! shadow-[0_1px_2px_rgb(15_29_48/0.08),0_0_0_1px_var(--color-border)]'
                : 'bg-transparent! font-medium text-fg-secondary! hover:text-fg!'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count ? (
              <span
                className={`rounded-full px-1.5 text-xs leading-[18px] font-semibold ${
                  selected ? 'bg-primary text-fg-on-action' : 'bg-border text-fg-secondary'
                }`}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
