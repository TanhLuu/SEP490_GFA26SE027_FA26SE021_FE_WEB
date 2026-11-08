/** Call-to-action button of the BizConnect marketing landing page (dark theme); app screens use shared/ui Button. */
import * as React from 'react';

export interface LandingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'default' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const variantStyles: Record<NonNullable<LandingButtonProps['variant']>, string> = {
  primary: 'btn-primary text-[#080B14]',
  default: 'btn-primary text-[#080B14]',
  secondary: 'btn-ghost',
  outline: 'btn-ghost',
  ghost: 'hover:bg-white/10 text-slate-200 hover:text-white',
  destructive: 'bg-red-600 text-white rounded-full hover:bg-red-700 shadow-sm',
  link: 'text-cyan-400 underline-offset-4 hover:underline normal-case tracking-normal',
};

const sizeStyles: Record<NonNullable<LandingButtonProps['size']>, string> = {
  default: 'px-5 py-2.5 text-sm',
  sm: 'px-3.5 py-1.5 text-xs',
  lg: 'px-7 py-3 text-base',
  icon: 'h-9 w-9 p-0 rounded-full',
};

function buttonVariants({
  variant = 'primary',
  size = 'default',
  className = '',
}: {
  variant?: LandingButtonProps['variant'];
  size?: LandingButtonProps['size'];
  className?: string;
} = {}): string {
  const v = variant ?? 'primary';
  const s = size ?? 'default';
  return [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
    variantStyles[v] || variantStyles.primary,
    sizeStyles[s] || sizeStyles.default,
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export const LandingButton = React.forwardRef<HTMLButtonElement, LandingButtonProps>(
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

LandingButton.displayName = 'LandingButton';
