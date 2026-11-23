import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import '@/styles/business-trade.css';

/** Presentation for business trade and assistant headings. */
export function BusinessWorkspaceHero({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="biz-trade-hero">
      <span className="biz-trade-eyebrow">
        <Icon name={icon} className="h-3.5 w-3.5" />
        {label}
      </span>
      <Icon name={icon} className="biz-trade-decoration" />
      {children}
    </div>
  );
}
