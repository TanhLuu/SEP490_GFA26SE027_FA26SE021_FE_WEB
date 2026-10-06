import { Icon } from '@/shared/ui';
import { AREA_PREVIEWS, LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/**
 * Modern Workspace Showcase presenting the three core application areas.
 * Real product architecture with role tags, scope indicators, and capability badges.
 */
function WorkspaceShowcase() {
  return (
    <div
      role="img"
      aria-label="Ba khu vực làm việc của BizConnect: quản trị nền tảng, quản trị hiệp hội và doanh nghiệp"
      className="relative mx-auto w-full max-w-lg rounded-2xl border border-border bg-surface p-4 shadow-overlay md:p-6"
    >
      {/* Window Titlebar */}
      <div className="mb-5 flex items-center justify-between border-b border-border pb-3.5">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-pill bg-danger/80" />
          <span className="h-3 w-3 rounded-pill bg-warning/80" />
          <span className="h-3 w-3 rounded-pill bg-success/80" />
          <span className="ml-2 text-caption font-medium text-fg-muted">BizConnect Workspace</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-primary-subtle px-2.5 py-0.5 text-[11px] font-semibold text-primary">
          <span className="h-1.5 w-1.5 rounded-pill bg-primary" />
          Hoạt động
        </span>
      </div>

      {/* 3 Application Area Cards */}
      <div className="flex flex-col gap-3">
        {AREA_PREVIEWS.map((area, idx) => {
          const isFeatured = idx === 1; // Highlight Association Admin as the operational core
          return (
            <div
              key={area.title}
              className={[
                'rounded-xl border p-4 transition-all',
                isFeatured
                  ? 'border-primary/40 bg-primary-subtle/40 shadow-card'
                  : 'border-border bg-subtle/50 hover:bg-subtle',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={[
                      'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      isFeatured
                        ? 'bg-primary text-fg-on-action'
                        : 'bg-surface text-fg shadow-card',
                    ].join(' ')}
                  >
                    <Icon name={area.icon} className="h-5 w-5" />
                  </span>
                  <div>
                    <span className="block text-body font-semibold text-fg">{area.title}</span>
                    <span className="block text-caption text-fg-muted">{area.scope}</span>
                  </div>
                </div>
                <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-mono font-medium text-fg-secondary">
                  {area.roleTag}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {area.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-caption font-medium text-fg-secondary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HeroSection() {
  const headingId = `${LANDING_SECTIONS.about}-title`;
  return (
    <section
      id={LANDING_SECTIONS.about}
      aria-labelledby={headingId}
      className="relative scroll-mt-20 overflow-hidden border-b border-border bg-page text-fg"
    >
      {/* Soft ambient brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[34rem] w-[50rem] max-w-full rounded-pill bg-primary-subtle opacity-70 blur-3xl"
      />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-14 pb-18 md:px-6 md:pt-18 md:pb-22 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:px-8 lg:pt-20 lg:pb-24">
        <div>
          <div className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-3.5 py-1 text-caption font-semibold text-fg-secondary shadow-card">
            <span aria-hidden="true" className="h-2 w-2 rounded-pill bg-primary" />
            <span>Nền tảng số đa hiệp hội & xúc tiến thương mại B2B</span>
          </div>
          <h1
            id={headingId}
            className="mt-6 text-balance text-h1 font-bold text-fg md:text-display lg:text-hero"
          >
            Kết nối doanh nghiệp.
            <span className="block text-primary">Vận hành hiệp hội thông minh hơn.</span>
          </h1>
          <p className="mt-6 max-w-xl text-body-lg text-fg-secondary leading-relaxed">
            BizConnect đồng bộ hóa quản lý hội viên, tổ chức sự kiện chuyên nghiệp, xúc tiến giao
            thương B2B và tích hợp trợ lý AI chuyên biệt cho các hiệp hội doanh nghiệp trên một nền
            tảng thống nhất.
          </p>
          <div className="mt-8">
            <LandingActions tone="light" />
          </div>
          {/* Trust & Architecture highlights */}
          <div className="mt-10 border-t border-border pt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-caption font-medium text-fg-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="check" className="h-4 w-4 text-primary" />
              Không gian số riêng cho từng hiệp hội
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="check" className="h-4 w-4 text-primary" />
              Bảo mật xác thực hai lớp (2FA/MFA)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="check" className="h-4 w-4 text-primary" />
              Trợ lý AI hỗ trợ vận hành
            </span>
          </div>
        </div>
        <WorkspaceShowcase />
      </div>
    </section>
  );
}
