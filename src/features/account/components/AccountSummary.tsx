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

/** Identity header of the account page: initials avatar, name, email and status badge. */
export function AccountSummary({ account }: { account: AuthAccount }) {
  const tone = getAccountStatusTone(account.status);
  return (
    <section
      aria-label="Tóm tắt tài khoản"
      className="bizconnect-card flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 shadow-card sm:flex-row sm:items-center"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-pill bg-primary-subtle text-title text-primary"
      >
        {initials(account.displayName)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-title text-fg">{account.displayName}</p>
        <p className="truncate text-body text-fg-secondary">{account.email}</p>
      </div>
      <span
        className={`inline-flex items-center gap-1.5 self-start rounded-pill border bg-surface px-3 py-1 text-caption font-semibold text-fg sm:self-center ${BORDER_CLASSES[tone]}`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-pill ${DOT_CLASSES[tone]}`} />
        {getAccountStatusLabel(account.status)}
      </span>
    </section>
  );
}
