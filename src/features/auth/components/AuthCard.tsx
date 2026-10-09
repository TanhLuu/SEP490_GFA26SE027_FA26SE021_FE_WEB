import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import { AuthBrandPanel } from './AuthBrandPanel';

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Khung thẻ chứa giao diện cho các bước xác thực (Login, Register, MFA, Password Reset).
 * Phong cách Prestigious Multi-Industry Business Association:
 * Crisp white card, smooth divider lines (#E2E7ED), elegant deep slate blue typography.
 */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const headingId = useId();
  return (
    <div className="grid w-full max-w-md overflow-hidden rounded-none border border-[#D1DCE8] bg-[#FFFFFF] shadow-[0_16px_48px_rgba(26,86,219,0.07)] sm:max-w-xl lg:max-w-4xl lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <AuthBrandPanel />
      <section aria-labelledby={headingId} className="flex flex-col justify-between p-6 sm:p-7 lg:px-9 lg:py-7 bg-[#FFFFFF]">
        <div>
          {/* Top navigation row: Quay về trang chủ & Nhận diện thương hiệu */}
          <div className="mb-2.5 flex items-center justify-between">
            <Link
              to="/"
              className="group inline-flex items-center gap-1.5 font-sans text-xs font-medium text-[#647890] transition-colors hover:text-[#1A56DB]"
              aria-label="Về trang chủ BizConnect"
            >
              <Icon name="arrowLeft" className="h-3 w-3 text-[#1A56DB] transition-transform group-hover:-translate-x-0.5" />
              <span>Về trang chủ</span>
            </Link>
            <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1A56DB]">
              BizConnect Security
            </span>
          </div>

          <h1 id={headingId} className="font-serif text-2xl font-normal tracking-tight text-[#0F1D30] sm:text-[1.75rem]">
            {title}
          </h1>

          {description ? (
            <p className="mt-1 font-sans text-xs sm:text-sm font-light leading-relaxed text-[#3E526A]">
              {description}
            </p>
          ) : null}

          <div className="mt-4 sm:mt-5">{children}</div>
        </div>

        {footer ? (
          <div className="mt-5 border-t border-[#E2E7ED] pt-3.5 text-center font-sans text-xs font-light text-[#647890]">
            {footer}
          </div>
        ) : null}
      </section>
    </div>
  );
}
