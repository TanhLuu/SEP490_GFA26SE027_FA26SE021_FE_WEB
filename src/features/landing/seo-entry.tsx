import { renderToStaticMarkup } from 'react-dom/server';
import { BizConnectLogo } from '@/shared/ui/BizConnectLogo';
import { LandingContent } from './components/LandingContent';
import { LandingFooter } from './components/LandingFooter';
import { MARKETING_DESCRIPTION, MARKETING_TITLE } from './model/marketingContent';

export function renderMarketing() {
  return {
    title: MARKETING_TITLE,
    description: MARKETING_DESCRIPTION,
    html: renderToStaticMarkup(
      <div className="landing-page">
        <header className="marketing-static-header marketing-container">
          <a href="/" aria-label="BizConnect — Trang chủ">
            <BizConnectLogo />
          </a>
          <nav aria-label="Điều hướng chính">
            <a href="#solutions">Giải pháp</a>
            <a href="#faq">Câu hỏi thường gặp</a>
            <a href="/login">Đăng nhập</a>
          </nav>
        </header>
        <LandingContent />
        <LandingFooter />
      </div>,
    ),
  };
}
