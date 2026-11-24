import { createContext, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Icon } from './Icon';
import { PageActionBar } from './PageActionBar';

export interface DetailHeaderProps {
  /** List page the record belongs to; shown as a Back button before the title. */
  back: { to: string; label: string };
  title: string;
  /** Long article titles remain readable on narrow screens. */
  wrapTitle?: boolean;
  /** Status badge shown next to the title. */
  status?: ReactNode;
  /** One quiet line under the title: code, key facts. */
  meta?: ReactNode;
  /** Record actions: the main ones as buttons, destructive ones in an action menu. */
  actions?: ReactNode;
}

/** Full-width row under the header; `undefined` outside a header's actions. */
const NoticeSlot = createContext<HTMLElement | null | undefined>(undefined);

/**
 * Feedback raised by a header action (for example a refused lifecycle command). Inside a
 * DetailHeader it spans the full header width under the title and buttons instead of squeezing in
 * beside them; elsewhere it renders in place.
 */
export function DetailHeaderNotice({ children }: { children: ReactNode }) {
  const slot = useContext(NoticeSlot);
  if (slot === undefined) return children;
  return slot ? createPortal(children, slot) : null;
}

/** Header of a record page: Back, title with status, a meta line and the record's actions. */
export function DetailHeader({
  back,
  title,
  wrapTitle = false,
  status,
  meta,
  actions,
}: DetailHeaderProps) {
  const [noticeSlot, setNoticeSlot] = useState<HTMLDivElement | null>(null);
  return (
    <PageActionBar>
      <header className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
        <Link
          to={back.to}
          aria-label={back.label}
          title={back.label}
          className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
        >
          <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className={`${wrapTitle ? 'min-w-0 break-words' : 'truncate'} text-title text-fg`}>
              {title}
            </h1>
            {status}
          </div>
          {meta ? (
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 text-caption text-fg-secondary">
              {meta}
            </div>
          ) : null}
        </div>
        {actions ? (
          <div
            className={`flex flex-wrap items-start gap-2${wrapTitle ? ' w-full justify-end sm:w-auto' : ''}`}
          >
            <NoticeSlot value={noticeSlot}>{actions}</NoticeSlot>
          </div>
        ) : null}
        <div ref={setNoticeSlot} className="w-full empty:hidden" />
      </header>
    </PageActionBar>
  );
}
