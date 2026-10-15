import { Link } from 'react-router';
import { authPaths } from '@/features/auth';
import { useLandingTheme } from '../context/ThemeContext';

const COLS = [
  {
    h: 'Nền tảng',
    links: [
      ['Tính năng', '#features'],
      ['Cách hoạt động', '#how'],
      ['Giải pháp', '#solutions'],
      ['Bảo mật', '#security'],
    ],
  },
  {
    h: 'Tài khoản',
    links: [
      ['Đăng nhập', authPaths.login],
      ['Đăng ký Hiệp hội', authPaths.register],
      ['Đăng ký Doanh nghiệp', authPaths.register],
    ],
  },
  {
    h: 'Pháp lý',
    links: [
      ['Chính sách quyền riêng tư', '#top'],
      ['Điều khoản dịch vụ', '#top'],
      ['Xử lý dữ liệu', '#security'],
    ],
  },
];

/**
 * Section: FOOTER
 */
export function LandingFooter() {
  const { theme } = useLandingTheme();

  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault();
      const id = href.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.pushState(null, '', href);
      }
    }
  };

  const isDark = theme === 'dark';

  return (
    <footer
      className={`border-t pt-16 pb-12 text-left relative overflow-hidden backdrop-blur-md ${
        isDark ? 'border-slate-800/80 bg-slate-950/60' : 'border-slate-200 bg-white/80'
      }`}
    >
      {/* Glow ambient background effect */}
      <div
        className="pointer-events-none absolute -bottom-20 left-1/2 -translate-x-1/2 h-60 w-[600px] rounded-full bg-cyan-500/10 blur-[100px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid max-w-6xl gap-10 px-6 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        {/* Brand Column */}
        <div className="space-y-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
            aria-label="Trang chủ BizConnect"
          >
            <span className="bg-brand-gradient relative grid h-8 w-8 place-items-center rounded-lg shadow-md group-hover:scale-105 transition-transform duration-200">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                style={{ color: '#ffffff' }}
              >
                <circle cx="6" cy="12" r="2.5" />
                <circle cx="18" cy="6" r="2.5" />
                <circle cx="18" cy="18" r="2.5" />
                <path d="M8.2 11 15.8 7M8.2 13l7.6 4" />
              </svg>
            </span>
            <span
              className={`text-lg font-bold tracking-tight group-hover:text-cyan-500 transition-colors ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              BizConnect
            </span>
          </Link>
          <p
            className={`max-w-xs text-sm leading-relaxed font-normal ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            Kết nối ứng dụng AI dành cho hiệp hội doanh nghiệp và xúc tiến thương mại B2B.
          </p>
        </div>

        {/* Links Columns */}
        {COLS.map((c) => (
          <div key={c.h}>
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-600">{c.h}</p>
            <ul className="mt-4 space-y-2.5 list-none p-0 m-0">
              {c.links.map(([title, href]) => (
                <li key={title}>
                  {href && href.startsWith('/') ? (
                    <Link
                      to={href}
                      className={`text-sm hover:translate-x-0.5 inline-block transition-all duration-200 ${
                        isDark
                          ? 'text-slate-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {title}
                    </Link>
                  ) : (
                    <a
                      href={href}
                      onClick={(e) => handleScroll(e, href || '')}
                      className={`text-sm hover:translate-x-0.5 inline-block transition-all duration-200 ${
                        isDark
                          ? 'text-slate-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {title}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Bottom Copyright Divider */}
      <div
        className={`relative mx-auto mt-12 max-w-6xl px-6 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${
          isDark ? 'border-slate-800/60 text-slate-500' : 'border-slate-200 text-slate-500'
        }`}
      >
        <p>© {new Date().getFullYear()} BizConnect. Mọi quyền được bảo lưu.</p>
        <p className={`font-mono ${isDark ? 'text-slate-600' : 'text-slate-500'}`}>
          Bảo mật · Tốc độ · Tin cậy
        </p>
      </div>
    </footer>
  );
}
