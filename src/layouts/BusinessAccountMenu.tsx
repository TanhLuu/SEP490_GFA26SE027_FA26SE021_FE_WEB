import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { Icon } from '@/shared/ui';

export function BusinessAccountMenu({ operational }: { operational: boolean }) {
  const { account } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label="Menu người dùng"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-xl px-2 text-body hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:w-full"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-subtle text-primary">
          <Icon name="user" className="h-4 w-4" />
        </span>
        <span className="hidden max-w-40 truncate text-left sm:inline lg:flex-1">
          {account?.displayName || 'Tài khoản của tôi'}
        </span>
        <span aria-hidden="true">▾</span>
      </button>
      {open ? (
        <nav
          id={panelId}
          aria-label="Tùy chọn người dùng"
          className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border border-border bg-surface p-2 shadow-overlay lg:bottom-full lg:left-0 lg:right-auto lg:top-auto lg:mb-2 lg:mt-0"
        >
          <Link
            to={accountPaths.home}
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-3 text-body hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Tài khoản
          </Link>
          {operational ? (
            <Link
              to="/business/payments"
              onClick={() => setOpen(false)}
              aria-current={pathname === '/business/payments' ? 'page' : undefined}
              className="block rounded-lg px-3 py-3 text-body hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Lịch sử giao dịch
            </Link>
          ) : null}
          {operational ? (
            <Link
              to="/business/support"
              onClick={() => setOpen(false)}
              aria-current={pathname.startsWith('/business/support') ? 'page' : undefined}
              className="block rounded-lg px-3 py-3 text-body hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Hỗ trợ
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
