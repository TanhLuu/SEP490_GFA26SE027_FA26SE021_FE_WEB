import { useAuth } from '@/core/auth';
import { useCallback } from 'react';
import { Link } from 'react-router';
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

const SETTINGS: { to: string; title: string }[] = [
  { to: '/association/membership-packages', title: 'Gói hội viên' },
  {
    to: tenantPaths.profile,
    title: 'Hồ sơ & trang giới thiệu',
  },
  {
    to: tenantPaths.settings,
    title: 'Cấu hình',
  },
  {
    to: '/association/billing',
    title: 'Phí & thanh toán',
  },
  {
    to: tenantPaths.support,
    title: 'Hỗ trợ',
  },
];

function PeriodBar({ startsAt, endsAt }: { startsAt?: string | null; endsAt?: string | null }) {
  const used = periodProgress(startsAt, endsAt);
  if (used === null) return null;
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-pill bg-subtle">
        <div
          className="h-full rounded-pill bg-primary transition-[width] duration-700 ease-out"
          style={{ width: `${used}%` }}
        />
      </div>
      <p className="mt-1.5 text-caption text-fg-muted">Thời gian đã dùng trong kỳ</p>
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
          <Alert tone="success" title="Hiệp hội đang hoạt động">
            {entitlements.data.features.filter((feature) => feature.operationalEnabled).length} tính
            năng đang được sử dụng.
          </Alert>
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
          <>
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
                    />
                  ),
                },
                {
                  label: 'Giá',
                  value: `${formatMoney(current.data.planVersion.priceAmount) ?? ''} / ${billingPeriodLabel(current.data.planVersion.billingPeriod).toLowerCase()}`,
                },
                { label: 'Bắt đầu', value: formatDate(current.data.startsAt) },
                { label: 'Kết thúc', value: formatDate(current.data.endsAt) },
              ]}
            />
            <PeriodBar startsAt={current.data.startsAt} endsAt={current.data.endsAt} />
          </>
        )}
      </Panel>
    </div>
  );
}

/** Share of the subscription period already used, for the progress bar (display only). */
function periodProgress(startsAt: string | null | undefined, endsAt: string | null | undefined) {
  const start = startsAt ? Date.parse(startsAt) : NaN;
  const end = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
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
      <section className="relative overflow-hidden rounded-[1.75rem] bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)] px-9 py-9 text-white shadow-card">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-40 h-[26rem] w-[26rem] rounded-full border border-white/15"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full border border-white/10"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-caption font-semibold uppercase tracking-[0.2em] text-white/70">
              {account?.displayName ? `Xin chào, ${account.displayName}` : 'Tổng quan'}
            </p>
            <h1 className="mt-3 font-serif text-[2.5rem] font-medium leading-tight text-white">
              Không gian hiệp hội
            </h1>
            <p className="mt-3 text-body-lg text-white/80">
              Theo dõi hiệp hội và chọn công việc cần xử lý.
            </p>
          </div>
          <a
            href={homeHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-5 text-body font-semibold text-primary shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            Xem trang giới thiệu
            <Icon name="arrowRight" className="h-4 w-4 -rotate-45" />
          </a>
        </div>
      </section>
      {staff ? (
        <Alert>Các chức năng được cấp quyền nằm trong menu hiệp hội.</Alert>
      ) : (
        <WithTenant>{(tenantId) => <Overview tenantId={tenantId} />}</WithTenant>
      )}
      {work.length > 0 ? (
        <section aria-label="Công việc thường dùng" className="space-y-4">
          <h2 className="text-h3 text-fg">Công việc thường dùng</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {work.map((section) => (
              <Link
                key={section.to}
                to={section.to}
                className="group flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-fg-on-action">
                  <Icon name={section.icon} className="h-5 w-5" />
                </span>
                <span className="block text-title text-fg">{section.title}</span>
                <span className="block text-body text-fg-secondary">{section.description}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-body font-semibold text-primary">
                  Mở
                  <Icon
                    name="arrowRight"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {settings.length > 0 ? (
        <Panel title="Quản lý hiệp hội">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {settings.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center gap-3 rounded-xl bg-subtle px-4 py-3.5 text-body font-medium text-fg transition-colors duration-200 hover:bg-primary-subtle hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-primary/60" />
                <span className="flex-1">{item.title}</span>
                <Icon
                  name="chevron"
                  className="h-4 w-4 -rotate-90 text-fg-muted transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
            ))}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
