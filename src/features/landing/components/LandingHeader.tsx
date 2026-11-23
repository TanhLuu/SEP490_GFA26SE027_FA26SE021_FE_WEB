import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Download, Menu, X } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
import { BizConnectLogo } from '@/shared/ui/BizConnectLogo';
import { LANDING_NAV } from '../model/landingContent';
import { usePortalSection } from '../model/usePortalSection';

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const visibleSection = usePortalSection(
    navRef,
    LANDING_NAV.map(({ id }) => id).join(','),
    'landing',
    true,
  );
  const activeSection = visibleSection ?? LANDING_NAV[0].id;
  const { status } = useAuth();

  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setOpen(false);
    const section = document.getElementById(id);
    if (section) {
      // Navigate directly to the selected section. Smooth scrolling made the
      // header briefly activate intermediate sections (for example Solutions)
      // before arriving at the requested destination.
      section.scrollIntoView({ behavior: 'instant', block: 'start' });
      window.history.pushState(null, '', `#${id}`);
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav
        ref={navRef}
        className="flex h-16 w-full items-center rounded-none border-b border-white/80 bg-white/80 px-3 shadow-lg shadow-slate-900/10 backdrop-blur-xl sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-12"
        aria-label="Điều hướng chính"
      >
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 lg:justify-self-start"
          aria-label="Trang chủ BizConnect"
        >
          <BizConnectLogo />
        </Link>

        <ul className="hidden h-full items-center justify-center gap-6 px-8 lg:flex">
          {LANDING_NAV.map(({ id, label }) => (
            <li key={id} className="flex h-full items-center">
              <a
                href={`#${id}`}
                aria-current={activeSection === id ? 'location' : undefined}
                onClick={(e) => handleScroll(e, id)}
                className="flex h-full items-center text-sm font-medium text-slate-600 transition-colors hover:text-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-600"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={open}
          aria-controls="landing-mobile-menu"
          className="ml-auto mr-2 grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-700 transition-colors hover:bg-green-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 lg:hidden"
        >
          {open ? (
            <X aria-hidden="true" className="h-5 w-5" />
          ) : (
            <Menu aria-hidden="true" className="h-5 w-5" />
          )}
        </button>

        <div className="flex shrink-0 items-center gap-2 lg:justify-self-end">
          <a
            href={MOBILE_APP_DOWNLOAD_URL}
            download
            aria-label="Tải ứng dụng BizConnect"
            title="Tải ứng dụng BizConnect"
            className="hidden h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-green-200 bg-white px-3.5 text-sm font-semibold text-green-800 transition-colors hover:border-green-300 hover:bg-green-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 sm:flex xl:px-4"
          >
            <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
            {/* Icon only while the section links share the header (lg); the label returns at xl. */}
            <span className="lg:hidden xl:inline">Tải ứng dụng</span>
          </a>
          <Link
            to={status === 'authenticated' ? APP_ENTRY_PATH : authPaths.login}
            className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-green-700 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 sm:gap-3 sm:px-6"
          >
            {status === 'authenticated' ? 'Vào ứng dụng' : 'Đăng nhập'}
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </Link>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="landing-mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mx-auto mt-2 max-w-screen-2xl overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-lg lg:hidden"
          >
            <div className="flex flex-col gap-1 p-4">
              {LANDING_NAV.map(({ id, label }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  aria-current={activeSection === id ? 'location' : undefined}
                  onClick={(e) => handleScroll(e, id)}
                  className="rounded-lg px-4 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-green-50 hover:text-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
                >
                  {label}
                </a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
