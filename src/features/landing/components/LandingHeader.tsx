import { Link } from 'react-router';
import { BrandMark } from '@/shared/ui';
import { LANDING_NAV } from '../model/landingContent';
import { LandingActions } from './LandingActions';

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6 lg:px-8">
        <Link to="/" className="shrink-0 rounded-md" aria-label="BizConnect — Trang chủ">
          {/* Wordmark is hidden on the narrowest screens so the actions keep their touch size. */}
          <span className="sm:hidden">
            <BrandMark compact />
          </span>
          <span className="hidden sm:inline-flex">
            <BrandMark />
          </span>
        </Link>
        <nav aria-label="Giới thiệu BizConnect" className="hidden md:block">
          <ul className="flex items-center gap-6">
            {LANDING_NAV.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="rounded-sm text-body font-medium text-fg-secondary hover:text-fg"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <LandingActions compact startLabel="Bắt đầu" />
      </div>
    </header>
  );
}
