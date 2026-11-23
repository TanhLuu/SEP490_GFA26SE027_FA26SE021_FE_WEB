import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/ui';

export function MembershipSectionHeading({
  icon,
  children,
}: {
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <span className="biz-member-heading">
      <span className="biz-member-heading-icon" aria-hidden="true">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span>{children}</span>
    </span>
  );
}
