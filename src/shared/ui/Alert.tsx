import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<AlertTone, string> = {
  info: 'border-l-[#0F1D30] border-[#E2E7ED] text-[#0F1D30]',
  success: 'border-l-success border-[#E2E7ED] text-[#0F1D30]',
  warning: 'border-l-warning border-[#E2E7ED] text-[#0F1D30]',
  danger: 'border-l-danger border-[#E2E7ED] text-[#0F1D30]',
};

const TONE_ICON_CLASSES: Record<AlertTone, string> = {
  info: 'bg-[#0F1D30]',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

// Tone is also conveyed by the visible title text, never by color alone.
const TONE_GLYPH: Record<AlertTone, string> = {
  info: 'i',
  success: '✓',
  warning: '!',
  danger: '!',
};

export interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}

export function Alert({ tone = 'info', title, children, action }: AlertProps) {
  // Errors interrupt (alert); confirmations and notices are announced politely (status).
  const role = tone === 'danger' ? 'alert' : 'status';
  return (
    <div
      role={role}
      className={`flex gap-3 rounded-none border border-l-4 bg-[#FFFFFF] p-3.5 text-xs font-sans leading-relaxed ${TONE_CLASSES[tone]}`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-none text-[11px] font-bold text-white ${TONE_ICON_CLASSES[tone]}`}
      >
        {TONE_GLYPH[tone]}
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-[#0F1D30]">{title}</p> : null}
        {children ? <div className="text-[#3E526A]">{children}</div> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}
