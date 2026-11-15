export type ButtonVariant =
  | 'primary'
  | 'primary-outline'
  | 'info-outline'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-outline'
  | 'warning';

export const BUTTON_BASE_CLASSES =
  'bc-system-button inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-button font-sans font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 active:scale-[0.98] select-none shadow-xs hover:shadow-sm';

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  // Brand tokens, so an association's chosen color (TenantColorScope) reaches its buttons.
  primary: 'bg-primary hover:bg-primary-hover active:bg-primary-pressed text-fg-on-action',
  'primary-outline':
    'border border-primary bg-surface text-primary hover:bg-primary/10 active:bg-primary/15',
  'info-outline': 'border border-info bg-surface text-info hover:bg-info/10 active:bg-info/15',
  secondary: 'bg-secondary hover:bg-secondary-hover text-secondary-foreground border border-border',
  outline:
    'border border-border bg-surface text-fg-secondary hover:bg-subtle hover:border-border-strong hover:text-fg',
  ghost: 'bg-transparent text-fg-secondary hover:bg-subtle hover:text-fg',
  'danger-outline':
    'border border-danger bg-surface text-danger hover:bg-danger/10 active:bg-danger/15',
  warning:
    'border border-warning/30 bg-warning/10 text-amber-800 hover:bg-warning/15 active:bg-warning/20',
  danger: 'bg-danger text-fg-on-action hover:brightness-95 active:brightness-90',
};

/**
 * Button look for elements that must stay links (navigation CTAs rendered with a router Link), so
 * semantics stay correct while visuals match the Button component.
 */
export function buttonClassName(
  variant: ButtonVariant = 'primary',
  options: { fullWidth?: boolean } = {},
): string {
  return [
    BUTTON_BASE_CLASSES,
    BUTTON_VARIANT_CLASSES[variant],
    options.fullWidth ? 'w-full' : '',
  ].join(' ');
}
