import { Icon } from '@/shared/ui';
import { AUDIENCES, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Audience section delineating the 3 system roles:
 * - Quản trị nền tảng (SUPER_ADMIN)
 * - Quản trị hiệp hội (ASSOCIATION_ADMIN)
 * - Đại diện doanh nghiệp (BUSINESS_OWNER)
 * Exact heading titles preserved for automated test validation.
 */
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
          description="Mỗi tài khoản được phân định một vai trò duy nhất, mang lại không gian làm việc chuyên biệt và an toàn tối đa."
        />
        <ul className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {AUDIENCES.map((audience) => (
            <li
              key={audience.role}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-7 shadow-card transition-all hover:border-primary/40 hover:shadow-overlay"
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-inverse text-fg-inverse">
                    <Icon name={audience.icon} className="h-6 w-6" />
                  </span>
                  <span className="rounded-md border border-border bg-subtle px-2.5 py-1 text-[11px] font-mono font-semibold text-fg-secondary">
                    {audience.role}
                  </span>
                </div>
                {/* Heading name must exactly match automated test queries */}
                <h3 className="mt-6 text-h3 font-bold text-fg">{audience.title}</h3>
                <p className="mt-3 text-body text-fg-secondary leading-relaxed">
                  {audience.description}
                </p>
                <div className="mt-6 border-t border-border pt-4">
                  <p className="text-caption font-semibold uppercase tracking-wider text-fg-muted">
                    Tính năng trọng tâm
                  </p>
                  <ul className="mt-3 flex flex-col gap-2">
                    {audience.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-caption text-fg-secondary"
                      >
                        <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-8 border-t border-border pt-4">
                <span className="inline-flex items-center gap-2 text-caption font-semibold text-fg">
                  <Icon name="check" className="h-4 w-4 text-success" />
                  {audience.channels}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
