import { Icon, type IconName } from '@/shared/ui';

/** Presentation shared by the company profile's section headings. */
export function CompanySectionHeading({ icon, title }: { icon: IconName; title: string }) {
  return (
    <span className="biz-company-heading">
      <span className="biz-company-heading-icon" aria-hidden="true">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span>{title}</span>
    </span>
  );
}
