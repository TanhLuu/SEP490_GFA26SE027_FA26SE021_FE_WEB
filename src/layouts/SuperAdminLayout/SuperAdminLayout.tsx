import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { BrandMark, Button, TEXT_LINK_CLASS } from '@/shared/ui';

/**
 * SUPER_ADMIN product-surface shell. Only the header chrome exists for now; platform administration
 * navigation is added together with the Platform feature.
 */
export function SuperAdminLayout() {
  const session = useAuthSession();
  const { account } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="rounded-md" aria-label="BizConnect — Khu vực quản trị">
              <BrandMark />
            </Link>
            <span className="rounded-pill bg-primary-subtle px-2.5 py-0.5 text-caption font-semibold text-primary">
              Quản trị nền tảng
            </span>
          </div>
          <nav aria-label="Tài khoản" className="flex items-center gap-4">
            <Link to={accountPaths.home} className={TEXT_LINK_CLASS}>
              {account?.displayName ?? 'Tài khoản'}
            </Link>
            <Button variant="outline" loading={signingOut} onClick={() => void signOut()}>
              Đăng xuất
            </Button>
          </nav>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-8 md:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
