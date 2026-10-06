import { Link } from 'react-router';
import { BrandMark } from '@/shared/ui';
import { LANDING_NAV } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/** Crisp, sticky header matching the bright platform theme with backdrop blur. */
export function LandingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6 lg:px-8">
        <Link
          to="/"
          className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          aria-label="BizConnect — Trang chủ"
        >
          <span className="sm:hidden">
            <BrandMark compact tone="default" />
          </span>
          <span className="hidden sm:inline-flex">
            <BrandMark tone="default" />
          </span>
        </Link>
        <nav aria-label="Giới thiệu BizConnect" className="hidden md:block">
          <ul className="flex items-center gap-6 lg:gap-8">
            {LANDING_NAV.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="rounded-sm text-body font-medium text-fg-secondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="shrink-0">
          <LandingActions compact tone="light" startLabel="Bắt đầu" />
        </div>
      </div>
    </header>
  );
}
