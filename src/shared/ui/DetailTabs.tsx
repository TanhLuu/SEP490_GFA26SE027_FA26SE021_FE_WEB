import type { KeyboardEvent } from 'react';

export interface DetailTabItem<T extends string> {
  id: T;
  label: string;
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

/**
 * Tab bar of a detail page (association, company…): one rounded track, the chosen section raised
 * on white. A console can restyle it through the `--detail-tabs-*` variables. Tab ids are `${idPrefix}-${id}-tab`; the panel is `${idPrefix}-tab-panel`.
 */
export function DetailTabs<T extends string>({
  tabs,
  active,
  onSelect,
  label,
  idPrefix,
}: {
  tabs: readonly DetailTabItem<T>[];
  active: T;
  onSelect: (tab: T) => void;
  label: string;
  idPrefix: string;
}) {
  // The `!` utilities override the SA underline-tab rules that every other tablist keeps.
  return (
    <div
      className="detail-tabs flex w-fit max-w-full flex-wrap gap-1! rounded-[var(--detail-tabs-radius,12px)]! border! border-[var(--detail-tabs-border,var(--border))]! bg-[var(--detail-tabs-track,var(--bc-color-bg-subtle))]! p-[var(--detail-tabs-padding,0.25rem)]!"
      role="tablist"
      aria-label={label}
      onKeyDown={moveFocus}
    >
      {tabs.map((tab) => {
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${idPrefix}-${tab.id}-tab`}
            aria-controls={`${idPrefix}-tab-panel`}
            tabIndex={selected ? 0 : -1}
            aria-selected={selected}
            onClick={() => onSelect(tab.id)}
            className={`flex min-h-9! shrink-0 items-center gap-1.5 rounded-[var(--detail-tab-radius,9px)]! border-0! px-3.5! py-0! text-sm whitespace-nowrap transition-colors ${
              selected
                ? 'bg-[var(--detail-tab-selected,var(--surface))]! font-semibold text-fg! shadow-[0_1px_2px_rgb(15_29_48/0.08),0_0_0_1px_var(--color-border)]'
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
