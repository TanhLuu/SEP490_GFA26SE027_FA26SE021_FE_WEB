import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Alert, Button, PageLoader, TEXT_LINK_CLASS } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { getAccountStatusLabel } from '../model/accountStatus';

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-body font-medium text-fg-secondary">{label}</dt>
      <dd className="text-body text-fg sm:col-span-2">
        {value ?? <span className="text-fg-muted">Chưa cập nhật</span>}
      </dd>
    </div>
  );
}

export function AccountPage() {
  const session = useAuthSession();
  const { account, accessContext } = useAuth();
  const [signingOut, setSigningOut] = useState<'current' | 'all' | null>(null);

  if (!account) return <PageLoader />;

  async function signOut(scope: 'current' | 'all') {
    if (signingOut) return;
    setSigningOut(scope);
    // The session guard redirects to login once local state is cleared.
    await session.logout(scope);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 text-fg">Tài khoản của tôi</h1>
        <p className="text-body text-fg-secondary">Thông tin tài khoản đăng nhập BizConnect.</p>
      </header>

      {accessContext.status === 'resolved' ? (
        <Alert
          tone="info"
          action={
            <Link to={APP_ENTRY_PATH} className={TEXT_LINK_CLASS}>
              Đến khu vực làm việc
            </Link>
          }
        >
          Bạn có thể tiếp tục tới khu vực làm việc của tài khoản.
        </Alert>
      ) : (
        // Not an authorization failure: the access context simply cannot be discovered yet.
        <Alert tone="info" title="Ngữ cảnh truy cập ứng dụng chưa khả dụng">
          Hệ thống chưa thể xác định khu vực làm việc cho tài khoản của bạn. Bạn vẫn có thể xem
          thông tin tài khoản tại đây.
        </Alert>
      )}

      <section
        aria-labelledby="account-profile-heading"
        className="rounded-lg border border-border bg-surface px-6 py-2 shadow-card"
      >
        <h2 id="account-profile-heading" className="sr-only">
          Thông tin cá nhân
        </h2>
        <dl className="divide-y divide-border">
          <DetailRow label="Họ và tên" value={account.displayName} />
          <DetailRow label="Email" value={account.email} />
          <DetailRow label="Số điện thoại" value={account.phone} />
          <DetailRow label="Trạng thái" value={getAccountStatusLabel(account.status)} />
          <DetailRow label="Xác thực email" value={formatDateTime(account.emailVerifiedAt)} />
          <DetailRow label="Ngày tạo" value={formatDateTime(account.createdAt)} />
        </dl>
      </section>

      <section
        aria-labelledby="account-session-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6 shadow-card"
      >
        <h2 id="account-session-heading" className="text-title text-fg">
          Phiên đăng nhập
        </h2>
        <p className="text-body text-fg-secondary">
          Đăng xuất khỏi mọi thiết bị sẽ kết thúc tất cả phiên đăng nhập của tài khoản này.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="secondary"
            loading={signingOut === 'current'}
            disabled={signingOut !== null}
            onClick={() => void signOut('current')}
          >
            Đăng xuất
          </Button>
          <Button
            variant="outline"
            loading={signingOut === 'all'}
            disabled={signingOut !== null}
            onClick={() => void signOut('all')}
          >
            Đăng xuất khỏi mọi thiết bị
          </Button>
        </div>
      </section>
    </div>
  );
}
