import { useId, type ReactNode } from 'react';

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Thẻ đơn chứa giao diện cho toàn bộ các bước xác thực; không kèm panel giới thiệu bên trái.
 */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const headingId = useId();
  return (
    <div className="auth-card">
      <section aria-labelledby={headingId} className="auth-panel">
        <div>
          <h1 id={headingId}>{title}</h1>

          {description ? <p className="auth-card-description">{description}</p> : null}

          <div className="auth-card-body">{children}</div>
        </div>

        {footer ? <div className="auth-card-footer">{footer}</div> : null}
      </section>
    </div>
  );
}
