import { Link } from 'react-router';
import { BrandMark } from '@/shared/ui';
import { LANDING_NAV } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/**
 * Section 1: HEADER – Thanh điều hướng đầu trang
 * Multi-industry Business Association - Minimal Executive Style.
 * Soft off-white background, elegant deep slate blue typography, minimal champagne gold accents.
 */
export function LandingHeader() {
  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.pushState(null, '', `#${id}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E7ED] bg-[#F8F9FA]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-6 px-6 sm:px-8 lg:px-12">
        <Link
          to="/"
          className="shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0F1D30]"
          aria-label="BizConnect — Trang chủ"
        >
          <span className="sm:hidden">
            <BrandMark compact tone="luxury" />
          </span>
          <span className="hidden sm:inline-flex">
            <BrandMark tone="luxury" />
          </span>
        </Link>

        {/* Menu điều hướng chính */}
        <nav aria-label="Giới thiệu BizConnect" className="hidden lg:block">
          <ul className="flex items-center gap-8 xl:gap-10">
            {LANDING_NAV.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={(e) => handleScroll(e, item.id)}
                  className="font-sans text-[11px] font-medium uppercase tracking-[0.18em] text-[#3E526A] transition-colors duration-200 hover:text-[#1A56DB] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1A56DB]"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Nút tác vụ: Đăng nhập | Đăng ký ngay */}
        <div className="shrink-0">
          <LandingActions compact tone="luxury" startLabel="Đăng ký ngay" />
        </div>
      </div>
    </header>
  );
}
