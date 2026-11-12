import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { billingPeriodLabel, platformApi, subscriptionStatus } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  buttonClassName,
  DetailList,
  Icon,
  LoadingBlock,
  Panel,
  StatusBadge,
  type IconName,
} from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { useTenantHomeHref } from '../model/tenantHome';
import { tenantPaths } from '../tenantPaths';
import { staffCanOpen } from '../model/staffAccess';

const WORK: { to: string; icon: IconName; title: string; description: string }[] = [
  {
    to: '/association/memberships',
    icon: 'members',
    title: 'Quản lý hội viên',
    description: 'Xem hội viên và xử lý yêu cầu gia nhập.',
  },
  {
    to: '/association/community/events',
    icon: 'events',
    title: 'Sự kiện',
    description: 'Tạo sự kiện, xem đăng ký và điểm danh.',
  },
  {
    to: '/association/community/content',
    icon: 'mail',
    title: 'Tin tức',
    description: 'Soạn bài viết và đăng thông báo.',
  },
  {
    to: '/association/insights/engagement',
    icon: 'compass',
    title: 'Gợi ý chăm sóc hội viên',
    description: 'Xem hoạt động được ghi nhận và gợi ý chăm sóc từ AI.',
  },
];

const SETTINGS: { to: string; icon: IconName; title: string; description: string }[] = [
  {
    to: '/association/membership-packages',
    icon: 'payments',
    title: 'Gói hội viên',
    description: 'Thiết lập danh mục gói và quyền lợi dành cho doanh nghiệp.',
  },
  {
    to: tenantPaths.profile,
    icon: 'association',
    title: 'Hồ sơ & trang giới thiệu',
    description: 'Giới thiệu thông tin hiệp hội và trang công khai.',
  },
  {
    to: tenantPaths.settings,
    icon: 'shield',
    title: 'Tính năng & tài liệu AI',
    description: 'Xem tính năng được cấp và quản lý tài liệu cho trợ lý AI.',
  },
  {
    to: '/association/billing',
    icon: 'payments',
    title: 'Phí & thanh toán',
    description: 'Phí hội viên, hóa đơn và tài khoản nhận tiền.',
  },
  {
    to: tenantPaths.support,
    icon: 'help',
    title: 'Hỗ trợ',
    description: 'Gửi yêu cầu trợ giúp và phối hợp Quản trị nền tảng.',
  },
];

function periodProgress(startsAt: string | null | undefined, endsAt: string | null | undefined) {
  const start = startsAt ? Date.parse(startsAt) : NaN;
  const end = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
}

function PeriodBar({ startsAt, endsAt }: { startsAt?: string | null; endsAt?: string | null }) {
  const used = periodProgress(startsAt, endsAt);
  if (used === null) return null;
  const pct = Math.round(used);
  return (
    <div className="mt-4 pt-3 border-t border-border/70 space-y-2">
      <div className="flex items-center justify-between text-caption font-medium">
        <span className="text-fg-secondary">Thời gian đã dùng trong kỳ</span>
        <span className="font-semibold text-primary">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-border/60">
        <div
          className="h-full rounded-full bg-linear-to-r from-primary to-electric transition-[width] duration-700 ease-out"
          style={{ width: `${used}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-caption text-fg-muted">
        <span>Bắt đầu: {formatDate(startsAt)}</span>
        <span>Kết thúc: {formatDate(endsAt)}</span>
      </div>
    </div>
  );
}

function Overview({ tenantId }: { tenantId: string }) {
  const loadEntitlements = useCallback(
    (signal: AbortSignal) => platformApi.entitlements(tenantId, signal),
    [tenantId],
  );
  const loadCurrent = useCallback(
    (signal: AbortSignal) => platformApi.currentSubscription(tenantId, signal),
    [tenantId],
  );
  const entitlements = useAsyncResource(loadEntitlements);
  const current = useAsyncResource(loadCurrent);
  const noCurrent = current.status === 'error' && normalizeError(current.error).status === 404;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Trạng thái hoạt động">
        {entitlements.status === 'error' && !entitlements.data ? (
          <WorkspaceError error={entitlements.error} onRetry={entitlements.reload} />
        ) : !entitlements.data ? (
          <LoadingBlock rows={1} />
        ) : entitlements.data.tenantOperational ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StatusBadge label="Hiệp hội đang hoạt động" tone="success" pulse />
            </div>
            <Alert tone="success" title="Không gian vận hành sẵn sàng">
              {entitlements.data.features.filter((feature) => feature.operationalEnabled).length}{' '}
              tính năng đang được kích hoạt và sử dụng hiệu lực.
            </Alert>
          </div>
        ) : (
          <Alert tone="warning" title="Hiệp hội chưa hoạt động">
            Không gian làm việc tạm khóa cho đến khi hiệp hội hoạt động và có kỳ đăng ký hiệu lực.
          </Alert>
        )}
      </Panel>
      <Panel
        title="Kỳ đăng ký hiện tại"
        actions={
          <Link to={tenantPaths.subscription} className={buttonClassName('outline')}>
            Quản lý
          </Link>
        }
      >
        {noCurrent ? (
          <Alert tone="warning">
            Hiệp hội không có kỳ đăng ký đang hiệu lực.{' '}
            <Link to={tenantPaths.subscription} className="font-medium underline">
              Xem gói và đăng ký
            </Link>
          </Alert>
        ) : current.status === 'error' && !current.data ? (
          <WorkspaceError error={current.error} onRetry={current.reload} />
        ) : !current.data ? (
          <LoadingBlock rows={1} />
        ) : (
          <div>
            <DetailList
              items={[
                {
                  label: 'Trạng thái',
                  value: (
                    <StatusBadge
                      {...subscriptionStatus(
                        current.data.status,
                        current.data.paymentVerified,
                        current.data.operation,
                      )}
                      pulse
                    />
                  ),
                },
                {
                  label: 'Giá',
                  value: `${formatMoney(current.data.planVersion.priceAmount) ?? ''} đ / ${billingPeriodLabel(current.data.planVersion.billingPeriod).toLowerCase()}`,
                },
                { label: 'Bắt đầu', value: formatDate(current.data.startsAt) },
                { label: 'Kết thúc', value: formatDate(current.data.endsAt) },
              ]}
            />
            <PeriodBar startsAt={current.data.startsAt} endsAt={current.data.endsAt} />
          </div>
        )}
      </Panel>
    </div>
  );
}

/** `/association`: association workspace overview. */
export function WorkspaceHomePage() {
  const { accessContext, account } = useAuth();
  const homeHref = useTenantHomeHref();
  const staff = accessContext.status === 'resolved' && accessContext.role === 'CUSTOM';
  const canOpen = (path: string) =>
    accessContext.status === 'resolved' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' ||
      (accessContext.role === 'CUSTOM' && staffCanOpen(path, accessContext.permissions)));
  const work = WORK.filter((item) => canOpen(item.to));
  const settings = SETTINGS.filter((item) => canOpen(item.to));

  // Same layout as the Super Admin overview: a one-line heading, the summary, then quick access.
  return (
    <div className="sa-dashboard pb-6">
      <header className="sa-dashboard-header flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] leading-[30px] font-semibold text-fg">Tổng quan hiệp hội</h1>
          <p className="sa-dashboard-description">
            {account?.displayName ? `Xin chào, ${account.displayName}. ` : ''}Theo dõi hiệp hội và
            chọn công việc cần xử lý.
          </p>
        </div>
        <a href={homeHref} target="_blank" rel="noreferrer" className={buttonClassName('outline')}>
          Xem trang giới thiệu
          <Icon name="arrowRight" className="h-4 w-4 -rotate-45" />
        </a>
      </header>

      {staff ? (
        <Alert>Các chức năng được cấp quyền nằm trong menu hiệp hội.</Alert>
      ) : (
        <WithTenant>{(tenantId) => <Overview tenantId={tenantId} />}</WithTenant>
      )}

      {work.length > 0 ? (
        <section aria-label="Công việc thường dùng" className="sa-dashboard-quick-access">
          <h2>Công việc thường dùng</h2>
          <div className="sa-dashboard-quick-grid">
            {work.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="sa-dashboard-quick-card assoc-settings-card group"
              >
                <span className="sa-dashboard-quick-icon">
                  <Icon name={item.icon} className="h-5 w-5" />
                </span>
                <div className="sa-dashboard-quick-copy">
                  <h3>{item.title}</h3>
                  <p title={item.description}>{item.description}</p>
                </div>
                <Icon
                  name="chevron"
                  className="sa-dashboard-quick-chevron h-4 w-4 -rotate-90 shrink-0 text-fg-muted transition-transform group-hover:translate-x-1 group-hover:text-primary"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {settings.length > 0 ? (
        <section aria-label="Quản lý & cấu hình hiệp hội" className="sa-dashboard-quick-access">
          <h2>Quản lý & cấu hình hiệp hội</h2>
          <div className="sa-dashboard-quick-grid">
            {settings.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="sa-dashboard-quick-card assoc-settings-card group"
              >
                <span className="sa-dashboard-quick-icon">
                  <Icon name={item.icon} className="h-5 w-5" />
                </span>
                <div className="sa-dashboard-quick-copy">
                  <h3>{item.title}</h3>
                  <p title={item.description}>{item.description}</p>
                </div>
                <Icon
                  name="chevron"
                  className="sa-dashboard-quick-chevron h-4 w-4 -rotate-90 shrink-0 text-fg-muted transition-transform group-hover:translate-x-1 group-hover:text-primary"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
