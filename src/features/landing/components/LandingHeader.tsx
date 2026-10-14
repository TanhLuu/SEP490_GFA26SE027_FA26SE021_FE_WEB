import { useState } from 'react';
import { Link } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, Menu, X, ArrowRight } from 'lucide-react';
import { useLandingTheme } from '../context/ThemeContext';
import { LANDING_NAV } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/**
 * Section 1: HEADER – Navigation Bar
 * Modern futuristic enterprise SaaS header.
 * - Font: Plus Jakarta Sans exclusively
 * - Header text strictly on a single line (whitespace-nowrap throughout)
 * - Rounded-full buttons & badges
 * - Preserves implicit role="banner" and auth entry points for automated tests.
 */
export function LandingHeader() {
  const { theme, toggleTheme } = useLandingTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.pushState(null, '', `#${id}`);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200/40 dark:border-white/[0.05] bg-[#F5F8FF]/90 dark:bg-[#080B14]/85 backdrop-blur-xl transition-colors duration-300 whitespace-nowrap">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 whitespace-nowrap flex-nowrap">
        {/* Brand Logo - Strictly 1 Line */}
        <Link
          to="/"
          className="shrink-0 flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-full whitespace-nowrap"
          aria-label="BizConnect — Trang chủ"
        >
          <div className="relative group flex items-center whitespace-nowrap">
            {/* Subtle glow behind logo */}
            <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-cyan-500/20 via-blue-500/20 to-violet-500/20 opacity-0 group-hover:opacity-100 blur-md transition-opacity duration-300" />
            <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 items-center justify-center text-xs font-bold tracking-wider rounded-xl bg-[#1A56DB] text-white border border-[#1A56DB] shadow-xs shrink-0"
              >
                BC
              </span>
              <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                BizConnect
              </span>
            </span>
          </div>
        </Link>

        {/* Main Desktop Navigation Menu - Strictly 1 Line */}
        <nav aria-label="Điều hướng chính" className="hidden lg:block whitespace-nowrap shrink-0">
          <ul className="flex items-center gap-1 xl:gap-2 whitespace-nowrap flex-nowrap">
            {LANDING_NAV.map((item) => (
              <li key={item.id} className="whitespace-nowrap shrink-0">
                <a
                  href={`#${item.id}`}
                  onClick={(e) => handleScroll(e, item.id)}
                  className="rounded-full px-3 xl:px-4 py-2 text-xs xl:text-sm font-semibold tracking-normal text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-all duration-200 whitespace-nowrap select-none"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Action Controls: Theme Toggle & LandingActions - Strictly 1 Line */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 whitespace-nowrap flex-nowrap">
          {/* Functional Dark/Light Theme Toggle with rounded-full */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 shadow-sm"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#45E6FF] transition-transform hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700 transition-transform hover:-rotate-12" />
            )}
          </button>

          {/* Desktop Auth CTAs (Đăng nhập & Bắt đầu với BizConnect / Vào ứng dụng) - Strictly 1 Line */}
          <div className="hidden sm:block shrink-0 whitespace-nowrap">
            <LandingActions compact tone="futuristic" startLabel="Đăng ký ngay" />
          </div>

          {/* Mobile Menu Hamburger Button with rounded-full */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 lg:hidden hover:bg-slate-100 dark:hover:bg-white/[0.08] shadow-sm"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer (Framer Motion) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden border-b border-slate-200/40 dark:border-white/[0.05] bg-[#F5F8FF]/95 dark:bg-[#080B14]/95 backdrop-blur-2xl lg:hidden whitespace-nowrap"
          >
            <div className="px-5 py-6 space-y-4">
              <nav aria-label="Điều hướng di động">
                <ul className="flex flex-col space-y-1">
                  {LANDING_NAV.map((item) => (
                    <li key={item.id} className="whitespace-nowrap">
                      <a
                        href={`#${item.id}`}
                        onClick={(e) => handleScroll(e, item.id)}
                        className="flex items-center justify-between rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                      >
                        <span className="whitespace-nowrap">{item.label}</span>
                        <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="pt-4 border-t border-slate-200/40 dark:border-white/[0.05] sm:hidden whitespace-nowrap">
                <LandingActions tone="futuristic" startLabel="Bắt đầu ngay" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
