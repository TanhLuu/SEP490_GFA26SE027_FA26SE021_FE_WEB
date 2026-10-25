export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'warning';

export const BUTTON_BASE_CLASSES =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-5 text-xs font-sans font-medium uppercase tracking-[0.16em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-focus';

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground border border-primary hover:opacity-90 active:opacity-80 shadow-xs',
  secondary:
    'bg-secondary text-secondary-foreground border border-border hover:bg-subtle hover:text-primary',
  outline:
    'border border-border bg-surface text-fg hover:border-primary hover:text-primary hover:bg-subtle',
  ghost: 'bg-transparent text-fg hover:bg-secondary hover:text-primary',
  warning: 'border border-warning bg-warning/10 text-warning hover:bg-warning/20',
  danger: 'bg-danger text-fg-on-action hover:opacity-90',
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
