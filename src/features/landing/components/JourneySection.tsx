import { JOURNEY_STEPS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * 5-step journey pipeline from initial connection to sustainable growth.
 * Connected horizontal layout on desktop, clean structured list on smaller viewports.
 */
export function JourneySection() {
  const headingId = `${LANDING_SECTIONS.journey}-title`;
  return (
    <section
      id={LANDING_SECTIONS.journey}
      aria-labelledby={headingId}
      className="scroll-mt-20 border-y border-border bg-subtle/40 px-4 py-20 md:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Quy trình đồng hành"
          title="Từ kết nối đến phát triển"
          description="Lộ trình 5 bước gắn kết doanh nghiệp hội viên và gia tăng giá trị cho cộng đồng hiệp hội."
        />
        <div className="relative mt-14">
          {/* Connecting line on desktop */}
          <span
            aria-hidden="true"
            className="absolute top-6 right-[10%] left-[10%] hidden h-0.5 bg-border-strong lg:block"
          />
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {JOURNEY_STEPS.map((step) => (
              <li
                key={step.title}
                className="relative flex flex-col rounded-xl border border-border bg-surface p-5 shadow-card transition-all hover:border-primary/40 lg:items-center lg:text-center"
              >
                <span className="relative z-10 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-pill border-2 border-primary bg-surface text-button font-bold text-primary ring-4 ring-primary-subtle">
                  {step.step}
                </span>
                <h3 className="mt-4 text-title font-semibold text-fg">{step.title}</h3>
                <p className="mt-2 text-body text-fg-secondary leading-relaxed">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
