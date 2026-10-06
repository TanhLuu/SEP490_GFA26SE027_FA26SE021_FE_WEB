import { LandingActions } from './LandingActions';

export function FinalCtaSection() {
  return (
    <section
      aria-labelledby="landing-final-cta-title"
      className="px-4 pb-16 md:px-6 md:pb-20 lg:px-8"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 rounded-xl border border-border bg-primary-subtle px-6 py-10 lg:flex-row lg:items-center lg:justify-between md:px-10">
        <div className="max-w-xl">
          <h2 id="landing-final-cta-title" className="text-h2 text-fg">
            Sẵn sàng bắt đầu với BizConnect?
          </h2>
          <p className="mt-2 text-body-lg text-fg-secondary">
            Tạo tài khoản để tham gia mạng lưới hiệp hội và doanh nghiệp trên BizConnect.
          </p>
        </div>
        <LandingActions startLabel="Tạo tài khoản" />
      </div>
    </section>
  );
}
