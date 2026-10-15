import * as React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'default' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-[#1A56D8] text-white border border-[#1A56D8] hover:bg-[#1E40AF] active:bg-[#1E3A8A] shadow-sm',
  default:
    'bg-[#1A56D8] text-white border border-[#1A56D8] hover:bg-[#1E40AF] active:bg-[#1E3A8A] shadow-sm',
  secondary:
    'bg-[#F1F4F8] text-[#0F1D30] dark:bg-white/[0.08] dark:text-white border border-[#E2E7ED] dark:border-white/10 hover:bg-[#E4ECF4] dark:hover:bg-white/[0.12] hover:text-[#1A56D8] dark:hover:text-[#45E6FF]',
  outline:
    'border border-[#E2E7ED] dark:border-white/15 bg-white dark:bg-transparent text-[#0F1D30] dark:text-white hover:border-[#1A56D8] hover:text-[#1A56D8] dark:hover:border-[#45E6FF] dark:hover:text-[#45E6FF] hover:bg-[#F8F9FA] dark:hover:bg-white/[0.04]',
  ghost:
    'bg-transparent text-[#0F1D30] dark:text-white hover:bg-[#F1F4F8] dark:hover:bg-white/[0.08] hover:text-[#1A56D8] dark:hover:text-[#45E6FF]',
  destructive:
    'bg-red-600 text-white border border-red-600 hover:bg-red-700 active:bg-red-800 shadow-sm',
  link: 'text-[#1A56D8] dark:text-[#45E6FF] underline-offset-4 hover:underline normal-case tracking-normal border-transparent',
};

const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
  default: 'h-10 px-5 py-2 text-xs',
  sm: 'h-8 px-3 text-xs',
  lg: 'h-12 px-8 text-sm',
  icon: 'h-10 w-10 p-0',
};

function buttonVariants({
  variant = 'primary',
  size = 'default',
  className = '',
}: {
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
} = {}): string {
  const v = variant ?? 'primary';
  const s = size ?? 'default';
  return [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-none font-semibold uppercase tracking-wider transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1A56D8] disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
    variantStyles[v] || variantStyles.primary,
    sizeStyles[s] || sizeStyles.default,
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'default',
      asChild = false,
      children,
      onClick,
      ...props
    },
    ref,
  ) => {
    const combinedClassName = buttonVariants({ variant, size, className });

    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{
        className?: string;
        onClick?: React.MouseEventHandler;
      }>;
      const childClassName = child.props.className || '';
      const childOnClick = child.props.onClick;

      return React.cloneElement(child, {
        ...props,
        className: [combinedClassName, childClassName].filter(Boolean).join(' '),
        onClick: (e: React.MouseEvent) => {
          onClick?.(e as React.MouseEvent<HTMLButtonElement>);
          childOnClick?.(e);
        },
        ref,
      } as Record<string, unknown>);
    }

    return (
      <button ref={ref} className={combinedClassName} onClick={onClick} {...props}>
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
