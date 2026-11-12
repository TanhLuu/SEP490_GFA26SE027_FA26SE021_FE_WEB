import { Link } from 'react-router';
import { ArrowUpRight, Mail } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLandingReveal } from '../model/useLandingReveal';
import { LANDING_NAV } from '../model/landingContent';
import { authPaths } from '@/features/auth';

const COLS = [
  {
    h: 'Nền tảng',
    links: LANDING_NAV.map(({ id, label }) => [label, `#${id}`]),
  },
  {
    h: 'Tài khoản',
    links: [
      ['Đăng nhập', authPaths.login],
      ['Đăng ký doanh nghiệp', authPaths.register],
    ],
  },
  {
    h: 'Pháp lý',
    links: [
      ['Chính sách quyền riêng tư', '#top'],
      ['Điều khoản dịch vụ', '#top'],
    ],
  },
];

const footerLinkClass =
  'inline-flex items-center gap-1.5 rounded text-sm leading-6 text-white/90 transition-colors hover:text-white hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-200 focus-visible:ring-offset-4 focus-visible:ring-offset-green-800';

export function LandingFooter() {
  const reveal = useLandingReveal();
  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault();
      const el = document.getElementById(href.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.pushState(null, '', href);
      }
    }
  };

  return (
    <footer id="lien-he" className="relative overflow-hidden bg-green-800 text-left text-white">
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-green-700/60 via-transparent to-green-950/40"
        aria-hidden="true"
      />
      <motion.div {...reveal(0, 'fade')} className="relative mx-auto max-w-6xl px-6 py-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr_1.3fr]">
          <div className="space-y-3 sm:col-span-2 lg:col-span-1">
            <Link
              to="/"
              className="group flex w-fit items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-200"
              aria-label="Trang chủ BizConnect"
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-green-800 shadow-sm">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  aria-hidden="true"
                >
                  <circle cx="6" cy="12" r="2.5" />
                  <circle cx="18" cy="6" r="2.5" />
                  <circle cx="18" cy="18" r="2.5" />
                  <path d="M8.2 11 15.8 7M8.2 13l7.6 4" />
                </svg>
              </span>
              <span className="text-lg font-bold tracking-tight text-white">BizConnect</span>
            </Link>
            <p className="max-w-xs text-xs leading-5 text-white/85">
              Kết nối ứng dụng AI dành cho hiệp hội doanh nghiệp và xúc tiến thương mại B2B.
            </p>
          </div>

          {COLS.map(({ h, links }) => (
            <div key={h}>
              <h2 className="text-xs font-bold uppercase tracking-wider text-white">{h}</h2>
              <ul className="mt-3 space-y-1.5">
                {links.map(([title, href]) => (
                  <li key={title}>
                    {href?.startsWith('/') ? (
                      <Link to={href} className={footerLinkClass}>
                        {title}
                        <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <a
                        href={href}
                        onClick={(e) => handleScroll(e, href || '')}
                        className={footerLinkClass}
                      >
                        {title}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Liên hệ admin</h2>
            <a href="mailto:bizconnect@gmail.com" className={`${footerLinkClass} mt-3 max-w-full`}>
              <Mail aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span className="break-all">bizconnect@gmail.com</span>
            </a>
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 border-t border-white/20 pt-4 text-xs leading-5 text-white/75 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} BizConnect. Mọi quyền được bảo lưu.</p>
          <p>Bảo mật · Tốc độ · Tin cậy</p>
        </div>
      </motion.div>
    </footer>
  );
}
