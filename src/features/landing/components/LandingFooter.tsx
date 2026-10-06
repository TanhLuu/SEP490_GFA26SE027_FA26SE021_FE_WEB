import { BrandMark } from '@/shared/ui';
import { LANDING_NAV } from '../model/landingContent';

/** Comprehensive enterprise footer providing structured navigation and architecture notes. */
export function LandingFooter() {
  return (
    <footer className="border-t border-border-inverse bg-inverse text-fg-inverse">
      <div className="mx-auto w-full max-w-6xl px-4 pt-14 pb-12 md:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand & Overview */}
          <div className="lg:col-span-1">
            <BrandMark tone="inverse" />
            <p className="mt-4 text-caption text-fg-inverse-muted leading-relaxed">
              Nền tảng số đa hiệp hội ứng dụng trí tuệ nhân tạo, tối ưu hóa công tác quản trị, vận
              hành sự kiện và xúc tiến thương mại B2B toàn diện.
            </p>
          </div>

          {/* Quick Navigation */}
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-fg-inverse">
              Điều hướng
            </p>
            <ul className="mt-4 flex flex-col gap-2.5">
              {LANDING_NAV.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="text-caption text-fg-inverse-muted transition-colors hover:text-fg-inverse"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* User Areas */}
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-fg-inverse">
              Phân hệ làm việc
            </p>
            <ul className="mt-4 flex flex-col gap-2.5 text-caption text-fg-inverse-muted">
              <li>Quản trị nền tảng (Super Admin)</li>
              <li>Quản trị hiệp hội (Association Admin)</li>
              <li>Đại diện doanh nghiệp (Business Owner)</li>
            </ul>
          </div>

          {/* Platform Standards */}
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-fg-inverse">
              Tiêu chuẩn nền tảng
            </p>
            <ul className="mt-4 flex flex-col gap-2.5 text-caption text-fg-inverse-muted">
              <li>Kiến trúc đa hiệp hội độc lập</li>
              <li>Xác thực hai lớp (2FA/MFA)</li>
              <li>Tối ưu trải nghiệm Web & Di động</li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border-inverse/60 pt-8 sm:flex-row text-caption text-fg-inverse-muted">
          <p>© {new Date().getFullYear()} BizConnect. Mọi quyền được bảo lưu.</p>
          <p>Nền tảng công nghệ phục vụ hiệp hội doanh nghiệp.</p>
        </div>
      </div>
    </footer>
  );
}
