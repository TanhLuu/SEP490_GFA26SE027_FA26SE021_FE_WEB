import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Alert, Button, buttonClassName, Icon, PageLoader } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { AccountSummary } from '../components/AccountSummary';

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-body text-fg-secondary">{label}</dt>
      <dd className="text-body font-medium text-fg">
        {value ?? <span className="font-normal text-fg-muted">Chưa cập nhật</span>}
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 text-fg">Tài khoản của tôi</h1>
        <p className="text-body text-fg-secondary">Thông tin tài khoản đăng nhập BizConnect.</p>
      </header>

      <AccountSummary account={account} />

      {accessContext.status === 'resolved' ? (
        <Alert
          tone="info"
          action={
            <Link to={APP_ENTRY_PATH} className={buttonClassName('primary')}>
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

      <div className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="account-profile-heading"
          className="bizconnect-card rounded-xl border border-border bg-surface p-6 shadow-card"
        >
          <h2 id="account-profile-heading" className="text-title text-fg">
            Thông tin cá nhân
          </h2>
          <dl className="mt-2 divide-y divide-border">
            <DetailRow label="Họ và tên" value={account.displayName} />
            <DetailRow label="Email" value={account.email} />
            <DetailRow label="Số điện thoại" value={account.phone} />
            <DetailRow label="Xác thực email" value={formatDateTime(account.emailVerifiedAt)} />
            <DetailRow label="Ngày tạo" value={formatDateTime(account.createdAt)} />
          </dl>
        </section>

        <section
          aria-labelledby="account-session-heading"
          className="bizconnect-card flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 shadow-card"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary-subtle text-primary">
              <Icon name="logout" className="h-5 w-5" />
            </span>
            <h2 id="account-session-heading" className="text-title text-fg">
              Phiên đăng nhập
            </h2>
          </div>
          <p className="text-body text-fg-secondary">
            Đăng xuất khỏi mọi thiết bị sẽ kết thúc tất cả phiên đăng nhập của tài khoản này.
          </p>
          <div className="mt-auto flex flex-col gap-3">
            <Button
              variant="secondary"
              fullWidth
              loading={signingOut === 'current'}
              disabled={signingOut !== null}
              onClick={() => void signOut('current')}
            >
              Đăng xuất
            </Button>
            <Button
              variant="outline"
              fullWidth
              loading={signingOut === 'all'}
              disabled={signingOut !== null}
              onClick={() => void signOut('all')}
            >
              Đăng xuất khỏi mọi thiết bị
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
