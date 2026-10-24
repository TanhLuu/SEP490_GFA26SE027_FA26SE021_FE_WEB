import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/ui';
import '@/styles/business-community.css';

/** Decorative page heading for the business community lists. */
export function CommunityPageHero({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="biz-community-hero">
      <span className="biz-community-eyebrow">
        <Icon name={icon} className="h-3.5 w-3.5" />
        {label}
      </span>
      <Icon name={icon} className="biz-community-decoration" />
      {children}
    </div>
  );
}
