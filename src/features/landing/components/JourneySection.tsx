import { JOURNEY_STEPS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/** Timeline: vertical on small screens, a connected horizontal line from `lg`. */
export function JourneySection() {
  const headingId = `${LANDING_SECTIONS.journey}-title`;
  return (
    <section
      id={LANDING_SECTIONS.journey}
      aria-labelledby={headingId}
      className="scroll-mt-20 border-y border-border bg-surface px-4 py-20 md:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Hành trình"
          title="Từ kết nối đến phát triển"
          description="Cách BizConnect đồng hành cùng doanh nghiệp trong mạng lưới hiệp hội."
        />
        <ol className="relative mt-14 grid gap-8 lg:grid-cols-5 lg:gap-6">
          <span
            aria-hidden="true"
            className="absolute top-5 right-[10%] left-[10%] hidden h-px bg-border-strong lg:block"
          />
          {JOURNEY_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="relative flex gap-4 lg:flex-col lg:items-center lg:text-center"
            >
              <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill border border-primary bg-surface text-button text-primary ring-4 ring-surface">
                {index + 1}
              </span>
              <div>
                <h3 className="text-title text-fg">{step.title}</h3>
                <p className="mt-1 text-body text-fg-secondary">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
