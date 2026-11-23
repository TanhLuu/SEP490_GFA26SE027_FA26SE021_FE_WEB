import type { AuthAccount } from '@/core/auth';
import {
  getAccountStatusLabel,
  getAccountStatusTone,
  type AccountStatusTone,
} from '../model/accountStatus';

// Tone colors the border and dot only; the label stays in body text color for AA contrast.
const BORDER_CLASSES: Record<AccountStatusTone, string> = {
  success: 'border-success',
  warning: 'border-warning',
  danger: 'border-danger',
  neutral: 'border-border-strong',
};

const DOT_CLASSES: Record<AccountStatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-fg-muted',
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return (
    letters
      .map((part) => part?.[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  );
}

/** Identity card of the account page: initials avatar, name, email and status badge. */
export function AccountSummary({ account }: { account: AuthAccount }) {
  const tone = getAccountStatusTone(account.status);
  return (
    <section
      aria-label="Tóm tắt tài khoản"
      className="flex items-center gap-3 rounded-[14px] border border-border bg-surface p-4 lg:flex-col lg:items-start"
    >
      <span
        aria-hidden="true"
        className="inline-flex size-12 shrink-0 items-center justify-center rounded-pill bg-primary-subtle text-base font-semibold text-primary"
      >
        {initials(account.displayName)}
      </span>
      {/* In the stacked (desktop) card the text spans the card width so long names wrap instead of overflowing. */}
      <div className="min-w-0 flex-1 lg:w-full lg:flex-none">
        <p
          className="line-clamp-2 text-base font-semibold break-words text-fg"
          title={account.displayName}
        >
          {account.displayName}
        </p>
        <p className="truncate text-[13px] text-fg-secondary" title={account.email}>
          {account.email}
        </p>
      </div>
      <span
        className={`inline-flex items-center gap-1.5 rounded-pill border bg-surface px-2.5 py-0.5 text-xs font-semibold text-fg ${BORDER_CLASSES[tone]}`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-pill ${DOT_CLASSES[tone]}`} />
        {getAccountStatusLabel(account.status)}
      </span>
    </section>
  );
}
