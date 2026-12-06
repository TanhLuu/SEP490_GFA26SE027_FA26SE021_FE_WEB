import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BizConnectLogo } from '@/shared/ui/BizConnectLogo';
import './AuthExperience.css';

/** The same public identity for sign-in, verification, recovery and the mobile registration guide. */
export function AuthExperience({ children }: { children: ReactNode }) {
  return (
    <div className="auth-experience">
      <header className="auth-experience-header">
        <Link to="/" aria-label="BizConnect — Trang chủ">
          <BizConnectLogo />
        </Link>
        <Link to="/" className="auth-home-link">
          <ArrowLeft aria-hidden="true" size={16} /> Về trang chủ
        </Link>
      </header>
      <div className="auth-experience-layout">
        <aside className="auth-brand-panel" aria-label="Giới thiệu BizConnect">
          <p className="auth-eyebrow">BIZCONNECT · NỀN TẢNG SAAS</p>
          <h2>
            Quản lý hiệp hội.
            <br />
            <span>Kết nối doanh nghiệp.</span>
          </h2>
          <p className="auth-brand-description">
            Một nơi để theo dõi hội viên, hội phí và các hoạt động của hiệp hội.
          </p>
          <ul className="auth-brand-features">
            {[
              ['01', 'Hội viên và hội phí', 'Theo dõi hồ sơ, gói đã mua và kỳ hội viên.'],
              ['02', 'Hoạt động hiệp hội', 'Tin tức, sự kiện, khảo sát và biểu quyết.'],
              ['03', 'Kết nối B2B', 'Tìm đối tác, gửi giới thiệu và trao đổi.'],
            ].map(([number, title, description]) => (
              <li key={number}>
                <span>{number}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>
          <a href="/#solutions" className="auth-brand-more">
            Tìm hiểu về nền tảng <ArrowRight aria-hidden="true" size={16} />
          </a>
          <p className="auth-brand-caption">Web cho hiệp hội · Android cho doanh nghiệp</p>
        </aside>
        <section className="auth-content" aria-label="Tài khoản BizConnect">
          {children}
        </section>
      </div>
      <footer className="auth-experience-footer">
        <span>BizConnect</span>
        <span>Quản lý hiệp hội và kết nối doanh nghiệp.</span>
      </footer>
    </div>
  );
}
