import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, Menu, X, ChevronDown } from 'lucide-react';
import { LANDING_NAV } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';
import { LandingActions } from './LandingActions';

const PRIMARY_NAV_LINKS = LANDING_NAV.slice(0, 3);
const DISCOVERY_NAV_LINKS = LANDING_NAV.slice(3);

/**
 * Section 1: HEADER – Floating Navigation Island
 */
export function LandingHeader() {
  const { theme, toggleTheme } = useLandingTheme();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault();
      setOpen(false);
      const disclosure = e.currentTarget.closest('details');
      if (disclosure) disclosure.open = false;
      const id = href.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.pushState(null, '', href);
      }
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4">
      <nav
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-4 py-2.5 transition-all duration-300 ${
          theme === 'dark'
            ? scrolled
              ? 'glass shadow-lg backdrop-blur-xl bg-slate-900/80 border border-slate-700/50'
              : 'glass backdrop-blur-md bg-slate-900/60 border border-white/10'
            : scrolled
              ? 'glass shadow-lg backdrop-blur-xl bg-white/90 border border-slate-200/80'
              : 'glass backdrop-blur-md bg-white/75 border border-slate-200/70'
        }`}
        aria-label="Điều hướng chính"
      >
        {/* Brand Logo with Connected Nodes Icon */}
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 group"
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
            className={`text-lg font-bold tracking-tight transition-colors ${
              theme === 'dark' ? 'text-white' : 'text-slate-900'
            } group-hover:text-cyan-500`}
          >
            BizConnect
          </span>
        </Link>

        {/* Center Desktop Navigation Links */}
        <ul className="hidden items-center gap-1 lg:flex">
          {PRIMARY_NAV_LINKS.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(e) => handleScroll(e, `#${id}`)}
                className={`relative rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all duration-200 active:scale-95 ${
                  theme === 'dark'
                    ? 'text-slate-300 hover:text-white hover:bg-white/5'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-slate-900/5'
                }`}
              >
                {label}
              </a>
            </li>
          ))}
          <li>
            <details className="group relative">
              <summary
                className={`flex cursor-pointer list-none items-center gap-1 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                  theme === 'dark'
                    ? 'text-slate-300 hover:bg-white/5 hover:text-white'
                    : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950'
                }`}
              >
                Khám phá
                <ChevronDown
                  aria-hidden="true"
                  className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                />
              </summary>
              <div
                className={`absolute left-0 top-full z-50 mt-2 min-w-56 rounded-xl border p-2 shadow-xl ${
                  theme === 'dark' ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
                }`}
              >
                {DISCOVERY_NAV_LINKS.map(({ id, label }) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    onClick={(e) => handleScroll(e, `#${id}`)}
                    className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                      theme === 'dark'
                        ? 'text-slate-300 hover:bg-white/5 hover:text-white'
                        : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950'
                    }`}
                  >
                    {label}
                  </a>
                ))}
              </div>
            </details>
          </li>
        </ul>

        {/* Right Action Controls: Theme toggle, Login, Start button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Chuyển sang giao diện ${theme === 'dark' ? 'sáng' : 'tối'}`}
            className={`glass grid h-9 w-9 place-items-center rounded-full active:scale-90 cursor-pointer transition-all ${
              theme === 'dark'
                ? 'text-slate-300 hover:text-white hover:bg-white/10 border border-white/10'
                : 'text-slate-700 hover:text-slate-950 hover:bg-slate-900/5 border border-slate-200'
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex items-center justify-center"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-cyan-400" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          {/* Desktop Auth CTAs */}
          <LandingActions compact />

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label="Mở hoặc đóng menu"
            aria-expanded={open}
            className={`glass grid h-9 w-9 place-items-center rounded-full active:scale-90 lg:hidden cursor-pointer transition-all ${
              theme === 'dark'
                ? 'text-slate-300 hover:text-white hover:bg-white/10 border border-white/10'
                : 'text-slate-700 hover:text-slate-950 hover:bg-slate-900/5 border border-slate-200'
            }`}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className={`glass shadow-2xl backdrop-blur-xl mx-auto mt-2 max-w-6xl rounded-2xl p-4 lg:hidden ${
              theme === 'dark'
                ? 'bg-slate-900/95 border border-slate-700/60'
                : 'bg-white/95 border border-slate-200'
            }`}
          >
            <div className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto">
              {LANDING_NAV.map(({ id, label }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={(e) => handleScroll(e, `#${id}`)}
                  className={`block rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                    theme === 'dark'
                      ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950'
                  }`}
                >
                  {label}
                </a>
              ))}
            </div>
            <div
              className={`mt-3 flex gap-2 border-t pt-4 ${
                theme === 'dark' ? 'border-white/10' : 'border-slate-200'
              }`}
            >
              <LandingActions compact={false} className="w-full justify-between" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
