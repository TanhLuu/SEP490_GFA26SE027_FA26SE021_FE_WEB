import { Link, Outlet } from 'react-router';
import { BrandMark, Icon } from '@/shared/ui';
import { useAuth } from '@/core/auth';

/**
 * Khung layout công khai cho các trang xác thực (Login, Register, MFA, Password Reset).
 * Phong cách Prestigious Multi-Industry Business Association:
 * Soft off-white background, elegant deep slate blue typography, smooth divider lines.
 * Cân đối vừa vặn 1 màn hình (100vh), loại bỏ thanh cuộn.
 */
export function PublicLayout() {
  const { status } = useAuth();
  return (
    <div className="flex h-screen max-h-screen flex-col overflow-hidden bg-[#F8F9FA] text-[#0F1D30] antialiased selection:bg-[#0F1D30] selection:text-[#FFFFFF]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-none focus:border focus:border-[#0F1D30] focus:bg-[#0F1D30] focus:px-4 focus:py-2 focus:text-[#FFFFFF]"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* Slim Header: 52px with smooth divider line */}
      <header className="shrink-0 border-b border-[#E2E7ED] bg-[#F8F9FA]/90 backdrop-blur-md">
        <div className="mx-auto flex h-13 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0F1D30]"
              aria-label="BizConnect — Trang chủ"
            >
              <BrandMark tone="luxury" />
            </Link>
          </div>

          <div className="flex items-center gap-4">
            {status === 'authenticated' ? (
              <nav
                aria-label="Doanh nghiệp và quyền truy cập"
                className="flex flex-wrap items-center gap-5 font-sans text-xs font-medium uppercase tracking-[0.15em] text-[#3E526A]"
              >
                <Link to="/business-registration" className="hover:text-[#0F1D30] transition-colors">
                  Đăng ký doanh nghiệp
                </Link>
                <Link to="/company-access" className="hover:text-[#0F1D30] transition-colors">
                  Quyền doanh nghiệp
                </Link>
                <Link to="/membership-access" className="hover:text-[#0F1D30] transition-colors">
                  Quyền hiệp hội
                </Link>
              </nav>
            ) : (
              <span className="hidden md:inline font-mono text-[10px] uppercase tracking-widest text-[#B8934A]">
                SECURE ACCESS PROTOCOL
              </span>
            )}

            {/* Nút trở về Landing Page */}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 border border-[#1A56DB] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-sans font-medium text-[#1A56DB] transition-all hover:bg-[#1A56DB] hover:text-[#FFFFFF] shadow-xs"
            >
              <Icon name="arrowLeft" className="h-3.5 w-3.5" />
              <span>Trở về trang chủ</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Viewport Frame: vừa khít màn hình, căn giữa tuyệt đối */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-4 lg:p-5 overflow-y-auto lg:overflow-visible focus:outline-none"
      >
        <Outlet />
      </main>

      {/* Compact Single-line Footer */}
      <footer className="shrink-0 border-t border-[#E2E7ED] bg-[#FFFFFF] text-[#647890]">
        <div className="mx-auto flex h-10 w-full max-w-6xl items-center justify-between px-4 text-xs font-light sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} BizConnect. Hệ thống định danh & điều hành liên minh thương mại.</span>
          <span className="hidden sm:inline font-mono text-[10px] text-[#8E9FAA]">256-BIT ENCRYPTION // SOC-2 READY</span>
        </div>
      </footer>
    </div>
  );
}
