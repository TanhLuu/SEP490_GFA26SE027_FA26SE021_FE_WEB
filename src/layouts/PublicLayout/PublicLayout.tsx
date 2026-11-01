import { Link, Outlet, useLocation } from 'react-router';
import { AuthExperience } from '@/features/auth/components/AuthExperience';
import { authPaths } from '@/features/auth/authPaths';
import { BrandMark, Icon } from '@/shared/ui';

/**
 * Khung layout công khai cho các trang xác thực (Login, Register, MFA, Password Reset).
 * Phong cách Prestigious Multi-Industry Business Association:
 * Soft off-white background, elegant deep slate blue typography, smooth divider lines.
 * Giữ header/footer trong viewport; nội dung dài tự cuộn và luôn truy cập được ở zoom 100%.
 */
export function PublicLayout() {
  const { pathname } = useLocation();
  const isAuthExperiencePage =
    pathname === authPaths.login ||
    pathname === authPaths.mfa ||
    pathname === authPaths.register ||
    pathname === authPaths.forgotPassword ||
    pathname === authPaths.verifyEmail ||
    pathname === authPaths.resetPassword;

  return (
    <div
      className={`flex h-dvh max-h-dvh flex-col overflow-hidden antialiased ${
        isAuthExperiencePage
          ? 'bg-ivory-bg text-ivory-ink'
          : 'bg-[#F8F9FA] text-[#0F1D30] selection:bg-[#0F1D30] selection:text-[#FFFFFF]'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-none focus:border focus:border-[#0F1D30] focus:bg-[#0F1D30] focus:px-4 focus:py-2 focus:text-[#FFFFFF]"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* Slim Header: 52px with smooth divider line */}
      {!isAuthExperiencePage ? (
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
              <span className="hidden md:inline font-mono text-[10px] uppercase tracking-widest text-[#B8934A]">
                SECURE ACCESS PROTOCOL
              </span>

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
      ) : null}

      {/* Scrollable main area: min-h-full centers short pages without the negative-overflow bug of my-auto */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none ${
          isAuthExperiencePage ? 'p-0' : 'p-3 sm:p-4 lg:p-5'
        }`}
      >
        {isAuthExperiencePage ? (
          <AuthExperience>
            <Outlet />
          </AuthExperience>
        ) : (
          <div className="mx-auto flex min-h-full w-full max-w-6xl items-center justify-center py-4">
            <Outlet />
          </div>
        )}
      </main>

      {/* Compact Single-line Footer */}
      {!isAuthExperiencePage ? (
        <footer className="shrink-0 border-t border-[#E2E7ED] bg-[#FFFFFF] text-[#647890]">
          <div className="mx-auto flex h-10 w-full max-w-6xl items-center justify-between px-4 text-xs font-light sm:px-6 lg:px-8">
            <span>
              © {new Date().getFullYear()} BizConnect. Hệ thống định danh & điều hành liên minh
              thương mại.
            </span>
            <span className="hidden sm:inline font-mono text-[10px] text-[#8E9FAA]">
              256-BIT ENCRYPTION // SOC-2 READY
            </span>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
