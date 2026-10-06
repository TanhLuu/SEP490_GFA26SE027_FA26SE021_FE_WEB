import { LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';
import { LandingIcon, type LandingIconName } from './LandingIcon';

const HUB_NODES: readonly { icon: LandingIconName; label: string; position: string }[] = [
  { icon: 'association', label: 'Hiệp hội', position: 'left-1/2 top-0 -translate-x-1/2' },
  { icon: 'members', label: 'Hội viên', position: 'right-0 top-1/2 -translate-y-1/2' },
  { icon: 'network', label: 'Kết nối B2B', position: 'bottom-0 left-1/2 -translate-x-1/2' },
  { icon: 'events', label: 'Sự kiện', position: 'left-0 top-1/2 -translate-y-1/2' },
];

/** Conceptual illustration of BizConnect as the hub; no product screenshots or figures. */
function ConnectionHub() {
  return (
    <div
      role="img"
      aria-label="BizConnect kết nối hiệp hội, hội viên, sự kiện và giao thương B2B"
      className="relative mx-auto aspect-square w-full max-w-sm"
    >
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full text-border-strong"
      >
        <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" strokeWidth="0.4" />
        <path
          d="M50 14V86M14 50H86"
          stroke="currentColor"
          strokeWidth="0.4"
          strokeDasharray="1.5 1.5"
        />
      </svg>
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-xl bg-primary text-fg-on-action shadow-overlay"
      >
        <span className="text-h3">BC</span>
        <span className="text-caption font-semibold">BizConnect</span>
      </div>
      {HUB_NODES.map((node) => (
        <div
          key={node.label}
          aria-hidden="true"
          className={`absolute flex items-center gap-2 rounded-pill border border-border bg-surface px-3 py-2 text-caption font-semibold text-fg shadow-card sm:text-body ${node.position}`}
        >
          <span className="text-primary">
            <LandingIcon name={node.icon} className="h-4 w-4" />
          </span>
          {node.label}
        </div>
      ))}
    </div>
  );
}

export function HeroSection() {
  const headingId = `${LANDING_SECTIONS.about}-title`;
  return (
    <section
      id={LANDING_SECTIONS.about}
      aria-labelledby={headingId}
      className="scroll-mt-20 border-b border-border bg-surface"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 md:px-6 md:py-20 lg:grid-cols-2 lg:px-8 lg:py-24">
        <div>
          <p className="inline-flex rounded-pill bg-primary-subtle px-3 py-1 text-caption font-semibold text-primary">
            Nền tảng đa hiệp hội ứng dụng AI
          </p>
          <h1 id={headingId} className="mt-5 text-h1 text-balance text-fg md:text-display">
            Kết nối doanh nghiệp.
            <span className="block text-primary">Vận hành hiệp hội thông minh hơn.</span>
          </h1>
          <p className="mt-5 max-w-xl text-body-lg text-fg-secondary">
            BizConnect đưa quản lý hiệp hội, chăm sóc hội viên, sự kiện, kết nối giao thương B2B và
            các tính năng hỗ trợ bởi AI về một nền tảng thống nhất cho hiệp hội và doanh nghiệp.
          </p>
          <div className="mt-8">
            <LandingActions />
          </div>
        </div>
        <ConnectionHub />
      </div>
    </section>
  );
}
