import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { BrandMark } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 11: FOOTER – Chân trang
 * Modern executive dark/light footer with Serif typography, rounded-full pill buttons/badges,
 * and comprehensive ecosystem navigation.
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
      className="relative z-10 border-t border-slate-200/40 dark:border-white/[0.05] bg-[#F5F8FF] dark:bg-[#080B14] text-slate-900 dark:text-slate-100 transition-colors duration-300 font-serif"
    >
      {/* Subtle ambient lighting at the footer */}
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-[280px] w-full max-w-6xl opacity-15 dark:opacity-20 blur-[120px]"
        style={{
          background: 'radial-gradient(circle, #537CFF 0%, #45E6FF 40%, transparent 70%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-5">
          {/* Cột 1 & 2: Brand overview */}
          <div className="lg:col-span-2 space-y-4">
            <Link
              to="/"
              className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-full"
              aria-label="BizConnect — Trang chủ"
            >
              <BrandMark tone="luxury" />
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              BizConnect là nền tảng SaaS đa khách thuê ứng dụng AI chuyên sâu, được thiết kế để kết
              nối Hiệp hội doanh nghiệp và xúc tiến thương mại B2B toàn diện.
            </p>
          </div>

          {/* Cột 3: Khám phá */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Nền tảng
            </h4>
            <ul className="mt-4 flex flex-col space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a
                  href={`#${LANDING_SECTIONS.about}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.about)}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Trang chủ
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.features}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.features)}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Tính năng cốt lõi
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.solutions}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.solutions)}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Giải pháp nền tảng
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.association}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.association)}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Dành cho Hiệp hội
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.business}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.business)}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Dành cho Doanh nghiệp
                </a>
              </li>
              <li>
                <a
                  href={`#${LANDING_SECTIONS.howItWorks}`}
                  onClick={(e) => handleScroll(e, LANDING_SECTIONS.howItWorks)}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Cách thức hoạt động
                </a>
              </li>
            </ul>
          </div>

          {/* Cột 4: Hỗ trợ & Liên hệ */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Hỗ trợ & Liên hệ
            </h4>
            <ul className="mt-4 flex flex-col space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a
                  href="#tro-giup"
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Trung tâm trợ giúp
                </a>
              </li>
              <li>
                <a
                  href="#faq"
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Câu hỏi thường gặp
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@bizconnect.vn"
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors flex items-center gap-1"
                >
                  <span>Hỗ trợ kỹ thuật</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="mailto:contact@bizconnect.vn"
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors flex items-center gap-1"
                >
                  <span>Hợp tác liên minh</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* Cột 5: Tài khoản & Đăng nhập */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Cổng dịch vụ
            </h4>
            <ul className="mt-4 flex flex-col space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link
                  to={authPaths.login}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-4 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-all"
                >
                  <span>Đăng nhập hệ thống</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </li>
              <li className="pt-1">
                <Link
                  to={authPaths.register}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Đăng ký Hiệp hội mới
                </Link>
              </li>
              <li>
                <Link
                  to={authPaths.register}
                  className="hover:text-cyan-600 dark:hover:text-[#45E6FF] transition-colors"
                >
                  Đăng ký Doanh nghiệp
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider & Copyright */}
        <div className="mt-16 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200/40 dark:border-white/[0.05] pt-8 text-xs text-slate-500 dark:text-slate-400">
          <p>
            © 2026 BizConnect. Nền tảng kết nối và xúc tiến thương mại B2B. Tất cả các quyền được
            bảo lưu.
          </p>
          <div className="flex items-center gap-6">
            <span className="hover:text-cyan-600 dark:hover:text-[#45E6FF] cursor-pointer transition-colors">
              Chính sách bảo mật
            </span>
            <span className="h-3 w-px bg-slate-300 dark:bg-slate-700" />
            <span className="hover:text-cyan-600 dark:hover:text-[#45E6FF] cursor-pointer transition-colors">
              Điều khoản dịch vụ
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
