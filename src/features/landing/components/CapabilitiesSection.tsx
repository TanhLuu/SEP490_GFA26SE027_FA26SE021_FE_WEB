import { Icon } from '@/shared/ui';
import { CAPABILITIES, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/** Bento grid: wide cells alternate sides so the six capabilities read as one composition. */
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
          eyebrow="Tính năng"
          title="Năng lực của nền tảng"
          description="Các nhóm chức năng chính trong định hướng sản phẩm BizConnect, được phát triển và mở rộng theo từng giai đoạn."
        />
        <ul className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((capability) => (
            <li
              key={capability.title}
              className={[
                'relative overflow-hidden rounded-xl border border-border bg-surface p-7 shadow-card transition-shadow hover:shadow-overlay',
                capability.wide ? 'lg:col-span-2' : '',
              ].join(' ')}
            >
              {/* Oversized faint icon as texture on wide cells. */}
              {capability.wide ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-6 -bottom-8 hidden text-primary-subtle lg:block"
                >
                  <Icon name={capability.icon} className="h-40 w-40" />
                </span>
              ) : null}
              <span className="relative inline-flex h-11 w-11 items-center justify-center rounded-md bg-primary-subtle text-primary">
                <Icon name={capability.icon} />
              </span>
              <h3 className="relative mt-5 text-title text-fg">{capability.title}</h3>
              <p className="relative mt-2 max-w-md text-body text-fg-secondary">
                {capability.description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
