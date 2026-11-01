import { useId, type ReactNode } from 'react';

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Khung nội dung chung cho các bước xác thực, không dùng thẻ nổi.
 */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const headingId = useId();
  return (
    <div className="auth-card">
      <section aria-labelledby={headingId} className="auth-panel">
        <div>
          <p className="ivory-eyebrow">Kết nối hiệp hội & doanh nghiệp</p>
          <h1 id={headingId} className="ivory-form-title">
            {title}
          </h1>

          {description ? <p className="ivory-form-description">{description}</p> : null}

          <div className="ivory-form-body">{children}</div>
        </div>

        {footer ? <div className="ivory-form-footer">{footer}</div> : null}
      </section>
    </div>
  );
}
