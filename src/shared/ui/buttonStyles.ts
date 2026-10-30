export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'warning';

export const BUTTON_BASE_CLASSES =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-sans font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 active:scale-[0.98] select-none shadow-xs';

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  // Brand tokens, so an association's chosen color (TenantColorScope) reaches its buttons.
  primary:
    'bg-primary hover:bg-primary-hover active:bg-primary-pressed text-fg-on-action shadow-xs hover:shadow-sm transition-all',
  secondary:
    'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200/80 shadow-xs transition-all',
  outline:
    'border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 shadow-xs transition-all',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all',
  warning: 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 active:bg-amber-200 shadow-xs transition-all',
  danger: 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-xs hover:shadow-sm transition-all',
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
