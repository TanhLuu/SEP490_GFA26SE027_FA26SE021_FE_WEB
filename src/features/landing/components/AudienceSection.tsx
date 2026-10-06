import { Icon } from '@/shared/ui';
import { AUDIENCES, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

export function AudienceSection() {
  const headingId = `${LANDING_SECTIONS.audience}-title`;
  return (
    <section
      id={LANDING_SECTIONS.audience}
      aria-labelledby={headingId}
      className="scroll-mt-20 px-4 py-20 md:px-6 md:py-24 lg:px-8"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id={headingId}
          eyebrow="Đối tượng sử dụng"
          title="Một nền tảng cho ba vai trò"
          description="Mỗi tài khoản có một vai trò, và BizConnect hiển thị đúng khu vực làm việc tương ứng."
        />
        <ul className="mt-14 grid gap-4 lg:grid-cols-3">
          {AUDIENCES.map((audience) => (
            <li
              key={audience.role}
              className="flex flex-col rounded-xl border border-border bg-surface p-7 shadow-card"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-inverse text-fg-inverse">
                <Icon name={audience.icon} />
              </span>
              <h3 className="mt-6 text-h3 text-fg">{audience.title}</h3>
              <p className="mt-1 text-caption font-medium tracking-wide text-fg-muted">
                {audience.role}
              </p>
              <p className="mt-4 flex-1 text-body text-fg-secondary">{audience.description}</p>
              <p className="mt-6 inline-flex items-center gap-2 border-t border-border pt-4 text-caption font-semibold text-fg">
                <Icon name="check" className="h-4 w-4 text-primary" />
                {audience.channels}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
