import { LandingActions } from './LandingActions';

/**
 * Final high-contrast Call-to-Action banner encouraging association registration.
 * Preserves the exact "Tạo tài khoản" link required by automated tests.
 */
export function FinalCtaSection() {
  return (
    <section
      aria-labelledby="landing-final-cta-title"
      className="px-4 py-16 md:px-6 md:py-20 lg:px-8"
    >
      <div className="relative mx-auto flex w-full max-w-6xl flex-col items-start gap-8 overflow-hidden rounded-2xl bg-inverse px-6 py-12 text-fg-inverse md:px-12 lg:flex-row lg:items-center lg:justify-between">
        {/* Subtle decorative glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-pill bg-primary opacity-25 blur-3xl"
        />
        <div className="relative max-w-2xl">
          <h2 id="landing-final-cta-title" className="text-h2 font-bold md:text-h1">
            Sẵn sàng nâng tầm quản trị & kết nối giao thương?
          </h2>
          <p className="mt-3 text-body-lg text-fg-inverse-muted leading-relaxed">
            Khởi tạo tài khoản ngay hôm nay để tham gia mạng lưới hiệp hội số hóa và tiếp cận các cơ
            hội hợp tác kinh doanh tiềm năng trên BizConnect.
          </p>
        </div>
        <div className="relative shrink-0">
          <LandingActions startLabel="Tạo tài khoản" tone="dark" />
        </div>
      </div>
    </section>
  );
}
