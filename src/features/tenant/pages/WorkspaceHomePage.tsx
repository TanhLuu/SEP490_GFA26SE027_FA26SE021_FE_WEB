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
import { staffCanOpen } from '../model/staffAccess';
import { tenantPaths } from '../tenantPaths';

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
    to: '/association/insights',
    icon: 'compass',
    title: 'Báo cáo hoạt động',
    description: 'Xem số liệu và mức tham gia của hội viên.',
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
    to: tenantPaths.branding,
    icon: 'layout',
    title: 'Nhận diện thương hiệu',
    description: 'Màu sắc thương hiệu, biểu trưng và tham chiếu logo.',
  },
  {
    to: tenantPaths.settings,
    icon: 'shield',
    title: 'Tính năng & cấu hình',
    description: 'Kích hoạt tính năng và thiết lập vận hành hệ thống.',
  },
  {
    to: tenantPaths.subscription,
    icon: 'payments',
    title: 'Gói nền tảng',
    description: 'Kỳ đăng ký dịch vụ, gia hạn hoặc chuyển đổi gói.',
  },
  {
    to: tenantPaths.usage,
    icon: 'compass',
    title: 'Hạn mức sử dụng',
    description: 'Giới hạn tài nguyên và mức sử dụng đã ghi nhận.',
  },
  {
    to: tenantPaths.support,
    icon: 'help',
    title: 'Hỗ trợ kỹ thuật',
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
    <div className="grid gap-6 lg:grid-cols-2">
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
                  value: <StatusBadge {...subscriptionStatus(current.data.status)} pulse />,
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

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
      {/* Hero section styled with Executive Royal Blue and ambient orbits */}
      <section className="association-dashboard-hero relative isolate overflow-hidden rounded-3xl px-6 py-8 text-white shadow-card sm:px-9 sm:py-9">
        <div aria-hidden="true" className="association-hero-orbit association-hero-orbit-one" />
        <div aria-hidden="true" className="association-hero-orbit association-hero-orbit-two" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-caption font-semibold tracking-wide text-white/90 backdrop-blur-md">
              <Icon name="sparkles" className="h-3.5 w-3.5 text-sky-300" />
              <span>
                {account?.displayName
                  ? `Xin chào, ${account.displayName}`
                  : 'BizConnect · Không gian làm việc'}
              </span>
            </div>
            <h1 className="mt-3.5 font-sans text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Không gian hiệp hội
            </h1>
            <p className="mt-2.5 max-w-xl text-body-lg text-white/85">
              Theo dõi hiệp hội và chọn công việc cần xử lý.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={homeHref}
              target="_blank"
              rel="noreferrer"
              className="association-home-cta inline-flex h-11 items-center gap-2 rounded-xl bg-white/95 px-4 text-body font-semibold text-primary shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Xem trang giới thiệu</span>
              <Icon name="arrowRight" className="h-4 w-4 -rotate-45" />
            </a>
          </div>
        </div>
      </section>

      {/* Access alert / Overview panels */}
      {staff ? (
        <Alert>Các chức năng được cấp quyền nằm trong menu hiệp hội.</Alert>
      ) : (
        <WithTenant>{(tenantId) => <Overview tenantId={tenantId} />}</WithTenant>
      )}

      {/* Work section with UIBusiness-style task cards */}
      {work.length > 0 ? (
        <section aria-label="Công việc thường dùng" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-h3 font-bold text-fg">Công việc thường dùng</h2>
            <span className="text-caption text-fg-muted">Thao tác định kỳ dành cho quản trị</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {work.map((section) => (
              <Link
                key={section.to}
                to={section.to}
                className="bizconnect-card assoc-task-card group flex min-h-44 flex-col justify-between rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <div>
                  <span className="assoc-task-icon bg-primary-subtle text-primary transition-colors">
                    <Icon name={section.icon} className="h-5 w-5" />
                  </span>
                  <div className="mt-4">
                    <h3 className="text-title font-bold text-fg transition-colors group-hover:text-primary">
                      {section.title}
                    </h3>
                    <p className="mt-1.5 text-body text-fg-secondary leading-relaxed line-clamp-2">
                      {section.description}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-body font-semibold text-primary">
                  <span>Mở</span>
                  <Icon
                    name="arrowRight"
                    className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Settings section with elegant grid cards */}
      {settings.length > 0 ? (
        <section aria-label="Quản lý & cấu hình hiệp hội" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-h3 font-bold text-fg">Quản lý & cấu hình hiệp hội</h2>
            <span className="text-caption text-fg-muted">Thiết lập hệ thống & hồ sơ</span>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {settings.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="bizconnect-card assoc-settings-card group flex items-start gap-4 rounded-xl border border-border/80 bg-surface p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary transition-colors group-hover:bg-primary-subtle group-hover:text-primary">
                  <Icon name={item.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-fg transition-colors group-hover:text-primary">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-caption text-fg-secondary line-clamp-1">
                    {item.description}
                  </span>
                </span>
                <Icon
                  name="chevron"
                  className="h-4 w-4 -rotate-90 shrink-0 text-fg-muted transition-transform group-hover:translate-x-1 group-hover:text-primary"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
