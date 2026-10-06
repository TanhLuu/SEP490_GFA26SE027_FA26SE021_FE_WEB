import { LandingActions } from './LandingActions';

export function FinalCtaSection() {
  return (
    <section
      aria-labelledby="landing-final-cta-title"
      className="px-4 pb-20 md:px-6 md:pb-24 lg:px-8"
    >
      <div className="relative mx-auto flex w-full max-w-6xl flex-col items-start gap-8 overflow-hidden rounded-xl bg-inverse px-6 py-12 text-fg-inverse md:px-12 lg:flex-row lg:items-center lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-pill bg-primary opacity-20 blur-3xl"
        />
        <div className="relative max-w-xl">
          <h2 id="landing-final-cta-title" className="text-h2 md:text-h1">
            Sẵn sàng bắt đầu với BizConnect?
          </h2>
          <p className="mt-3 text-body-lg text-fg-inverse-muted">
            Tạo tài khoản để tham gia mạng lưới hiệp hội và doanh nghiệp trên BizConnect.
          </p>
        </div>
        <div className="relative">
          <LandingActions startLabel="Tạo tài khoản" tone="dark" />
        </div>
      </div>
    </section>
  );
}
