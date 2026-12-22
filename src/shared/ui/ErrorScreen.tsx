import type { ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import { Icon, type IconName } from './Icon';

export interface ErrorScreenProps {
  /** Short status code shown large behind the icon (for example "404"); never the only message. */
  code?: string;
  icon: IconName;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** A quiet line under the actions, for example where to get help. */
  hint?: ReactNode;
  /**
   * `page` fills the viewport with the brand on top (no shell around it); `area` sits inside a workspace shell and
   * centres itself in the content column.
   */
  variant?: 'page' | 'area';
}

/** One look for every error and "not available" state: 404, 403, unexpected failures, unavailable portals. */
export function ErrorScreen({
  code,
  icon,
  title,
  description,
  actions,
  hint,
  variant = 'page',
}: ErrorScreenProps) {
  const body = (
    <div className="relative flex w-full max-w-xl flex-col items-center text-center">
      {code ? (
        <p
          aria-hidden="true"
          className="text-[112px] leading-none font-bold tracking-tight text-primary/10 select-none sm:text-[144px]"
        >
          {code}
        </p>
      ) : null}
      <span
        className={`${code ? '-mt-14 sm:-mt-16' : ''} inline-flex size-16 items-center justify-center rounded-[20px] border border-border bg-surface text-primary shadow-card`}
      >
        <Icon name={icon} className="size-8" />
      </span>
      {code ? (
        <p className="mt-5 text-caption font-semibold tracking-wide text-primary uppercase">
          Mã lỗi {code}
        </p>
      ) : null}
      <h1 className={`${code ? 'mt-1' : 'mt-5'} text-h2 text-balance text-fg`}>{title}</h1>
      {description ? (
        <div className="mt-3 max-w-md text-body text-pretty text-fg-secondary">{description}</div>
      ) : null}
      {actions ? <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div> : null}
      {hint ? <p className="mt-6 text-caption text-fg-muted">{hint}</p> : null}
    </div>
  );
  if (variant === 'area')
    return (
      <section className="flex min-h-[60vh] w-full items-center justify-center px-4 py-12">
        {body}
      </section>
    );
  return (
    <main className="guest-error relative isolate flex min-h-screen flex-col overflow-hidden bg-page">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(48rem_24rem_at_50%_0%,var(--color-primary-subtle),transparent)]"
      />
      <header className="px-6 py-5 sm:px-10">
        <a href="/" aria-label="BizConnect — trang chính" className="inline-flex rounded-md">
          <BrandMark />
        </a>
      </header>
      <div className="flex flex-1 items-center justify-center px-4 pb-20">{body}</div>
    </main>
  );
}
