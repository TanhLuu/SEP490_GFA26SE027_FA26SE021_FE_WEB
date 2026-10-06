export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

export const BUTTON_BASE_CLASSES =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-button transition-colors';

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-fg-on-action shadow-card hover:bg-primary-hover active:bg-primary-pressed',
  secondary: 'bg-secondary text-secondary-fg hover:bg-border',
  outline:
    'border border-border-strong bg-surface text-fg shadow-card hover:border-fg-placeholder hover:bg-subtle',
  ghost: 'bg-transparent text-primary hover:bg-primary-subtle',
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
