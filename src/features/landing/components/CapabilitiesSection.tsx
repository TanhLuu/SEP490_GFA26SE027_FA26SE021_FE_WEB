import { CAPABILITIES, LANDING_SECTIONS } from '../model/landingContent';
import { LandingIcon } from './LandingIcon';
import { SectionHeading } from './SectionHeading';

export function CapabilitiesSection() {
  const headingId = `${LANDING_SECTIONS.capabilities}-title`;
  return (
    <section
      id={LANDING_SECTIONS.capabilities}
      aria-labelledby={headingId}
      className="scroll-mt-20 px-4 py-16 md:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Tính năng"
          title="Năng lực của nền tảng"
          description="Các nhóm chức năng chính trong định hướng sản phẩm BizConnect, được phát triển và mở rộng theo từng giai đoạn."
        />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((capability) => (
            <li
              key={capability.title}
              className="rounded-lg border border-border bg-surface p-6 shadow-card"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-primary-subtle text-primary">
                <LandingIcon name={capability.icon} />
              </span>
              <h3 className="mt-4 text-title text-fg">{capability.title}</h3>
              <p className="mt-2 text-body text-fg-secondary">{capability.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
