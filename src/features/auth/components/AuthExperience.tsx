import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { authPaths } from '../authPaths';
import '@/styles/ivory-editorial.css';

export function AuthExperience({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const registering = pathname === authPaths.register;

  return (
    <div className="ivory-editorial ivory-auth" data-theme="light">
      <header className="ivory-header">
        <Link to="/" className="ivory-wordmark" aria-label="BizConnect — Trang chủ">
          BizConnect<span aria-hidden="true">.</span>
        </Link>
        <Link to={registering ? authPaths.login : authPaths.register} className="ivory-header-link">
          {registering ? 'Đăng nhập' : 'Đăng ký'}
          <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <div className="ivory-auth-content">{children}</div>
      <footer className="ivory-auth-footer">
        <p>Kết nối hôm nay, phát triển bền vững ngày mai.</p>
        <span>BizConnect · Hiệp hội & Doanh nghiệp</span>
      </footer>
    </div>
  );
}
