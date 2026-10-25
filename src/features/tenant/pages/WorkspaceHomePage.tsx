import { useAuth } from '@/core/auth';
import { useCallback } from 'react';
import { Moon, Sun } from 'lucide-react';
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
import { useAssociationTheme } from '../components/AssociationThemeContext';
import { tenantPaths } from '../tenantPaths';

const SECTIONS: { to: string; icon: IconName; title: string; description: string }[] = [
  {
    to: tenantPaths.profile,
    icon: 'association',
    title: 'Hồ sơ hiệp hội',
    description: 'Giới thiệu và thông tin liên hệ.',
  },
  {
    to: tenantPaths.branding,
    icon: 'layout',
    title: 'Nhận diện',
    description: 'Màu sắc và tham chiếu logo.',
  },
  {
    to: tenantPaths.settings,
    icon: 'shield',
    title: 'Cấu hình',
    description: 'Tính năng và cấu hình chung.',
  },
  {
    to: tenantPaths.subscription,
    icon: 'payments',
    title: 'Gói & thanh toán',
    description: 'Kỳ đăng ký, gia hạn, đổi gói.',
  },
  {
    to: tenantPaths.usage,
    icon: 'compass',
    title: 'Hạn mức',
    description: 'Giới hạn và mức sử dụng đã ghi nhận.',
  },
  {
    to: tenantPaths.support,
    icon: 'help',
    title: 'Hỗ trợ',
    description: 'Gửi yêu cầu tới Quản trị nền tảng.',
  },
];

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
          <Alert tone="warning">Hiệp hội không có kỳ đăng ký đang hiệu lực.</Alert>
        ) : current.status === 'error' && !current.data ? (
          <WorkspaceError error={current.error} onRetry={current.reload} />
        ) : !current.data ? (
          <LoadingBlock rows={1} />
        ) : (
          <DetailList
            items={[
              {
                label: 'Trạng thái',
                value: <StatusBadge {...subscriptionStatus(current.data.status)} />,
              },
              {
                label: 'Giá',
                value: `${formatMoney(current.data.planVersion.priceAmount) ?? ''} / ${billingPeriodLabel(current.data.planVersion.billingPeriod).toLowerCase()}`,
              },
              { label: 'Bắt đầu', value: formatDate(current.data.startsAt) },
              { label: 'Kết thúc', value: formatDate(current.data.endsAt) },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}

/** `/association`: association workspace overview. */
export function WorkspaceHomePage() {
  const { accessContext } = useAuth();
  const { theme, toggleTheme } = useAssociationTheme();
  const staff = accessContext.status === 'resolved' && accessContext.role === 'CUSTOM';
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
      <section className="association-dashboard-hero relative isolate overflow-hidden rounded-3xl px-6 py-7 text-white shadow-card sm:px-9 sm:py-9">
        <div aria-hidden="true" className="association-hero-orbit association-hero-orbit-one" />
        <div aria-hidden="true" className="association-hero-orbit association-hero-orbit-two" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-caption font-semibold uppercase tracking-[0.18em] text-white/75">
              BizConnect · Không gian làm việc
            </p>
            <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-white sm:text-4xl">
              Không gian hiệp hội
            </h1>
            <p className="mt-3 max-w-xl text-body-lg leading-relaxed text-white/80">
              Quản lý hồ sơ, cấu hình và gói dịch vụ của hiệp hội.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Chuyển sang giao diện ${theme === 'dark' ? 'sáng' : 'tối'}`}
            aria-pressed={theme === 'dark'}
            className="association-theme-toggle inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </section>
      {staff ? (
        <Alert>Các chức năng được cấp quyền nằm trong menu hiệp hội.</Alert>
      ) : (
        <WithTenant>{(tenantId) => <Overview tenantId={tenantId} />}</WithTenant>
      )}
      <section aria-label="Quản lý hiệp hội" className="space-y-4">
        <h2 className="text-h3 text-fg">Truy cập nhanh</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(staff ? [] : SECTIONS).map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className="group flex min-h-36 items-start gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary transition-colors group-hover:bg-primary group-hover:text-fg-on-action">
                <Icon name={section.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-title text-fg">{section.title}</span>
                <span className="mt-1 block text-body text-fg-secondary">
                  {section.description}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-body font-semibold text-primary">
                  Mở{' '}
                  <Icon
                    name="arrowRight"
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
