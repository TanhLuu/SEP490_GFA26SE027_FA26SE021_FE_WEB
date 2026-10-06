import { Icon } from '@/shared/ui';
import { AREA_PREVIEWS, LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';

const STACK_OFFSETS = ['lg:left-0 lg:top-0', 'lg:left-10 lg:top-28', 'lg:left-20 lg:top-56'];

/**
 * The three application areas as layered cards: real product structure, no screenshots, metrics
 * or names. The front card is light so the stack reads clearly on the dark hero.
 */
function AreaStack() {
  return (
    <div
      role="img"
      aria-label="Ba khu vực làm việc của BizConnect: quản trị nền tảng, quản trị hiệp hội và doanh nghiệp"
      className="relative mx-auto flex w-full max-w-md flex-col gap-4 lg:block lg:h-[26rem]"
    >
      {AREA_PREVIEWS.map((area, index) => {
        const front = index === AREA_PREVIEWS.length - 1;
        return (
          <div
            key={area.title}
            aria-hidden="true"
            className={[
              'rounded-xl border p-5 lg:absolute lg:w-[22rem]',
              STACK_OFFSETS[index] ?? '',
              front
                ? 'border-border bg-surface text-fg shadow-overlay'
                : 'border-border-inverse bg-inverse-raised text-fg-inverse',
            ].join(' ')}
          >
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex h-10 w-10 items-center justify-center rounded-md ${front ? 'bg-primary text-fg-on-action' : 'bg-inverse text-fg-inverse'}`}
              >
                <Icon name={area.icon} className="h-5 w-5" />
              </span>
              <span className="text-title">{area.title}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {area.tags.map((tag) => (
                <span
                  key={tag}
                  className={`rounded-pill border px-2.5 py-1 text-caption font-medium ${front ? 'border-border text-fg-secondary' : 'border-border-inverse text-fg-inverse-muted'}`}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function HeroSection() {
  const headingId = `${LANDING_SECTIONS.about}-title`;
  return (
    <section
      id={LANDING_SECTIONS.about}
      aria-labelledby={headingId}
      className="relative scroll-mt-20 overflow-hidden bg-inverse text-fg-inverse"
    >
      {/* One soft brand-blue glow; the surface stays flat everywhere else. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-pill bg-primary opacity-20 blur-3xl"
      />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-4 pt-16 pb-20 md:px-6 md:pt-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:px-8 lg:pt-24 lg:pb-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-pill border border-border-inverse px-3 py-1 text-caption font-semibold text-fg-inverse-muted">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-pill bg-primary" />
            Nền tảng đa hiệp hội ứng dụng AI
          </p>
          <h1 id={headingId} className="mt-6 text-h1 text-balance md:text-display lg:text-hero">
            Kết nối doanh nghiệp.
            <span className="block text-fg-inverse-muted">Vận hành hiệp hội thông minh hơn.</span>
          </h1>
          <p className="mt-6 max-w-xl text-body-lg text-fg-inverse-muted">
            BizConnect đưa quản lý hiệp hội, chăm sóc hội viên, sự kiện, kết nối giao thương B2B và
            các tính năng hỗ trợ bởi AI về một nền tảng thống nhất cho hiệp hội và doanh nghiệp.
          </p>
          <div className="mt-10">
            <LandingActions tone="dark" />
          </div>
        </div>
        <AreaStack />
      </div>
    </section>
  );
}
