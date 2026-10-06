import { AUDIENCES, LANDING_SECTIONS } from '../model/landingContent';
import { LandingIcon } from './LandingIcon';
import { SectionHeading } from './SectionHeading';

export function AudienceSection() {
  const headingId = `${LANDING_SECTIONS.audience}-title`;
  return (
    <section
      id={LANDING_SECTIONS.audience}
      aria-labelledby={headingId}
      className="scroll-mt-20 px-4 py-16 md:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Đối tượng sử dụng"
          title="Một nền tảng cho ba vai trò"
          description="Mỗi tài khoản có một vai trò, và BizConnect hiển thị đúng khu vực làm việc tương ứng."
        />
        <ul className="mt-12 grid gap-4 lg:grid-cols-3">
          {AUDIENCES.map((audience) => (
            <li
              key={audience.role}
              className="flex flex-col rounded-lg border border-border bg-surface p-6 shadow-card"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-primary-subtle text-primary">
                  <LandingIcon name={audience.icon} />
                </span>
                <div>
                  <h3 className="text-title text-fg">{audience.title}</h3>
                  <p className="text-caption font-medium text-fg-muted">{audience.role}</p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-body text-fg-secondary">{audience.description}</p>
              <p className="mt-4 border-t border-border pt-4 text-caption font-semibold text-fg">
                {audience.channels}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
