import { Icon } from '@/shared/ui';
import { CAPABILITIES, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * 3-equal-column capability grid showcasing the 6 core pillars of BizConnect.
 * Features enriched highlights, clean typography, and interactive hover elevation.
 */
export function CapabilitiesSection() {
  const headingId = `${LANDING_SECTIONS.capabilities}-title`;
  return (
    <section
      id={LANDING_SECTIONS.capabilities}
      aria-labelledby={headingId}
      className="scroll-mt-20 px-4 py-20 md:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Năng lực cốt lõi"
          title="Năng lực của nền tảng"
          description="Hệ thống phân hệ chuyên biệt đáp ứng trọn vẹn quy trình vận hành của hiệp hội và nhu cầu kết nối của doanh nghiệp."
        />
        <ul className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((capability) => (
            <li
              key={capability.title}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-7 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-overlay"
            >
              <div>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-lg border border-primary/20 bg-primary-subtle text-primary">
                  <Icon name={capability.icon} className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-title font-semibold text-fg">{capability.title}</h3>
                <p className="mt-2 text-body text-fg-secondary leading-relaxed">
                  {capability.description}
                </p>
              </div>
              <ul className="mt-6 border-t border-border pt-4 flex flex-col gap-2">
                {capability.highlights.map((highlight) => (
                  <li
                    key={highlight}
                    className="flex items-center gap-2 text-caption font-medium text-fg-secondary"
                  >
                    <Icon name="check" className="h-4 w-4 shrink-0 text-primary" />
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
