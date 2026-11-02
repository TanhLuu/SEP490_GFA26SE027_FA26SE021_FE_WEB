import { useId, type ReactNode } from 'react';

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Thẻ đơn chứa giao diện cho toàn bộ các bước xác thực; không kèm panel giới thiệu bên trái.
 */
export function AuthCard({ title, description, children, footer, className = '' }: AuthCardProps) {
  const headingId = useId();
  return (
    <div className={`auth-card w-full max-w-xl overflow-hidden rounded-3xl border ${className}`}>
      <section
        aria-labelledby={headingId}
        className="auth-panel flex flex-col justify-between p-5 sm:p-7 lg:p-9"
      >
        <div>
          <h1 id={headingId} className="text-2xl font-bold tracking-tight sm:text-[1.75rem]">
            {title}
          </h1>

          {description ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
          ) : null}

          <div className="mt-6 sm:mt-7">{children}</div>
        </div>

        {footer ? (
          <div className="mt-7 border-t border-slate-200/70 pt-4 text-center text-xs text-slate-500">
            {footer}
          </div>
        ) : null}
      </section>
    </div>
  );
}
