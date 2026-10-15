import { Link } from 'react-router';
import { BrandMark } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 11: FOOTER – Chân trang
 * Multi-industry Business Association - Clean, balanced grid layout with plenty of white space.
 * Soft off-white background, elegant deep slate blue typography, minimal bright blue accents.
 */
export function LandingFooter() {
  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.pushState(null, '', `#${id}`);
    }
  };

  return (
    <footer
      id={LANDING_SECTIONS.contact}
      className="relative z-10 border-t border-[#E2E7ED] bg-[#FFFFFF] text-[#0F1D30]"
    >
      <div className="mx-auto w-full max-w-7xl px-6 py-16 sm:px-8 md:py-20 lg:px-12">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-5">
          {/* Cột 1 & 2: Brand intro */}
          <div className="lg:col-span-2">
            <Link
              to="/"
              className="inline-block focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1A56DB]"
              aria-label="BizConnect — Trang chủ"
            >
              <BrandMark tone="luxury" />
            </Link>
            <p className="mt-6 max-w-sm font-sans text-sm font-light leading-[1.8] text-[#3E526A]">
              Nền tảng kết nối và xúc tiến thương mại dành cho Hiệp hội và Doanh nghiệp.
            </p>
            <div className="mt-6 flex items-center gap-3 font-mono text-xs text-[#1A56DB]">
              <span>TIÊU CHUẨN ĐIỀU HÀNH 2026</span>
              <span className="h-1 w-1 bg-[#1A56DB]" />
              <span>BẢO MẬT B2B</span>
            </div>
          </div>

          {/* Cột 3: Khám phá */}
          <div>
            <h4 className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F1D30]">
              Khám phá
            </h4>
            <ul className="mt-5 flex flex-col gap-3 font-sans text-sm font-light text-[#3E526A]">
              <li>
                <a
                  href={`#${LANDING_SECTIONS.about}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.about)}
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Trang chủ
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.solutions}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.solutions)}
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Giải pháp
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.association}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.association)}
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Dành cho Hiệp hội
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.business}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.business)}
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Dành cho Doanh nghiệp
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.b2b}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.b2b)}
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Xúc tiến thương mại
                </a>
              </li>
            </ul>
          </div>

          {/* Cột 4: Hỗ trợ */}
          <div>
            <h4 className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F1D30]">
              Hỗ trợ
            </h4>
            <ul className="mt-5 flex flex-col gap-3 font-sans text-sm font-light text-[#3E526A]">
              <li>
                <a href="#tro-giup" className="transition-colors hover:text-[#1A56DB]">
                  Hướng dẫn sử dụng
                </a>
              </li>
              <li>
                <a href="#faq" className="transition-colors hover:text-[#1A56DB]">
                  Câu hỏi thường gặp
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@bizconnect.vn"
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Hỗ trợ Hiệp hội
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@bizconnect.vn"
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Hỗ trợ Doanh nghiệp
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.contact}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.contact)}
                  className="transition-colors hover:text-[#1A56DB]"
                >
                  Liên hệ
                </a>
              </li>
            </ul>
          </div>

          {/* Cột 5: Tài khoản */}
          <div>
            <h4 className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F1D30]">
              Tài khoản
            </h4>
            <ul className="mt-5 flex flex-col gap-3 font-sans text-sm font-light text-[#3E526A]">
              <li>
                <Link to={authPaths.login} className="transition-colors hover:text-[#1A56DB]">
                  Đăng nhập
                </Link>
              </li>
              <li>
                <Link to={authPaths.register} className="transition-colors hover:text-[#1A56DB]">
                  Đăng ký Hiệp hội
                </Link>
              </li>
              <li>
                <Link to={authPaths.register} className="transition-colors hover:text-[#1A56DB]">
                  Đăng ký Doanh nghiệp
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Hairline Divider & Copyright */}
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-[#E2E7ED] pt-8 sm:flex-row">
          <p className="font-sans text-xs font-light text-[#647890]">
            © 2026 BizConnect. Tất cả các quyền được bảo lưu.
          </p>
          <div className="flex items-center gap-6 font-sans text-xs font-light text-[#647890]">
            <span className="hover:text-[#1A56DB] cursor-pointer transition-colors">
              Chính sách bảo mật
            </span>
            <span className="h-3 w-px bg-[#E2E7ED]" />
            <span className="hover:text-[#1A56DB] cursor-pointer transition-colors">
              Điều khoản dịch vụ
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
