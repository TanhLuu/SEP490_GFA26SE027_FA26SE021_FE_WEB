import { useState } from 'react';
import { Link } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, Menu, X, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLandingTheme } from '../context/ThemeContext';
import { LANDING_NAV } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/**
 * Section 1: HEADER – Navigation Bar
 * Synchronized with mockup design tokens:
 * - Brand Primary: #1A56D8, Hover: #1E40AF
 * - Sharp borders and square corners (rounded-none)
 * - Typography: uppercase tracking-wider for actions & navigation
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
    <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#080B14]/90 backdrop-blur-xl transition-colors duration-300 whitespace-nowrap">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 whitespace-nowrap flex-nowrap">
        {/* Brand Logo - Strictly 1 Line */}
        <Link
          to="/"
          className="shrink-0 flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1A56D8] rounded-none whitespace-nowrap"
          aria-label="BizConnect — Trang chủ"
        >
          <div className="relative group flex items-center whitespace-nowrap">
            <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 items-center justify-center text-xs font-bold tracking-wider rounded-none bg-[#1A56D8] text-white border border-[#1A56D8] shadow-xs shrink-0"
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
                  className="rounded-none px-3 xl:px-4 py-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 hover:text-[#1A56D8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-all duration-200 whitespace-nowrap select-none"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Action Controls: Theme Toggle & LandingActions - Strictly 1 Line */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 whitespace-nowrap flex-nowrap">
          {/* Functional Dark/Light Theme Toggle with Button */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-[#1A56D8] dark:hover:text-white transition-all duration-200 shadow-sm"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#1A56D8] dark:text-[#45E6FF] transition-transform hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700 transition-transform hover:-rotate-12" />
            )}
          </Button>

          {/* Desktop Auth CTAs (Đăng nhập & Bắt đầu với BizConnect / Vào ứng dụng) */}
          <div className="hidden sm:block shrink-0 whitespace-nowrap">
            <LandingActions compact tone="futuristic" startLabel="Đăng ký ngay" />
          </div>

          {/* Mobile Menu Hamburger Button with Button component */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 lg:hidden hover:bg-slate-100 dark:hover:bg-white/[0.08] shadow-sm"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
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
            className="overflow-hidden border-b border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#080B14]/95 backdrop-blur-2xl lg:hidden whitespace-nowrap"
          >
            <div className="px-5 py-6 space-y-4">
              <nav aria-label="Điều hướng di động">
                <ul className="flex flex-col space-y-1">
                  {LANDING_NAV.map((item) => (
                    <li key={item.id} className="whitespace-nowrap">
                      <a
                        href={`#${item.id}`}
                        onClick={(e) => handleScroll(e, item.id)}
                        className="flex items-center justify-between rounded-none px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-[#1A56D8] dark:hover:text-white transition-colors whitespace-nowrap"
                      >
                        <span className="whitespace-nowrap">{item.label}</span>
                        <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 sm:hidden whitespace-nowrap">
                <LandingActions tone="futuristic" startLabel="Bắt đầu ngay" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
