export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'warning';

export const BUTTON_BASE_CLASSES =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-none px-5 text-xs font-sans font-medium uppercase tracking-[0.16em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1A56DB]';

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1A56DB] text-[#FFFFFF] border border-[#1A56DB] hover:bg-[#1E40AF] active:bg-[#1E3A8A] shadow-xs',
  secondary:
    'bg-[#F1F4F8] text-[#0F1D30] border border-[#E2E7ED] hover:bg-[#E4ECF4] hover:text-[#1A56DB]',
  outline:
    'border border-[#E2E7ED] bg-[#FFFFFF] text-[#0F1D30] hover:border-[#1A56DB] hover:text-[#1A56DB] hover:bg-[#F8F9FA]',
  ghost: 'bg-transparent text-[#0F1D30] hover:bg-[#F1F4F8] hover:text-[#1A56DB]',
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
