import { JOURNEY_STEPS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

export function JourneySection() {
  const headingId = `${LANDING_SECTIONS.journey}-title`;
  return (
    <section
      id={LANDING_SECTIONS.journey}
      aria-labelledby={headingId}
      className="scroll-mt-20 border-y border-border bg-surface px-4 py-16 md:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Hành trình"
          title="Từ kết nối đến phát triển"
          description="Cách BizConnect đồng hành cùng doanh nghiệp trong mạng lưới hiệp hội."
        />
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-3">
          {JOURNEY_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="relative flex gap-4 rounded-lg border border-border bg-page p-5 lg:flex-col lg:gap-3"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-primary text-button text-fg-on-action">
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
