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
  PageHeader,
  Panel,
  StatusBadge,
  type IconName,
} from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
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
    to: '/association/insights',
    icon: 'compass',
    title: 'Báo cáo hoạt động',
    description: 'Xem số liệu và mức tham gia của hội viên.',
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
    title: 'Tính năng',
  },
  {
    to: tenantPaths.subscription,
    title: 'Gói nền tảng',
  },
  {
    to: tenantPaths.usage,
    title: 'Hạn mức',
  },
  {
    to: tenantPaths.support,
    title: 'Hỗ trợ',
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
  const staff = accessContext.status === 'resolved' && accessContext.role === 'CUSTOM';
  const canOpen = (path: string) =>
    accessContext.status === 'resolved' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' ||
      (accessContext.role === 'CUSTOM' && staffCanOpen(path, accessContext.permissions)));
  const work = WORK.filter((item) => canOpen(item.to));
  const settings = SETTINGS.filter((item) => canOpen(item.to));
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Không gian hiệp hội"
        description="Theo dõi hiệp hội và chọn công việc cần xử lý."
      />
      {staff ? (
        <Alert>Các chức năng được cấp quyền nằm trong menu hiệp hội.</Alert>
      ) : (
        <WithTenant>{(tenantId) => <Overview tenantId={tenantId} />}</WithTenant>
      )}
      {work.length > 0 ? (
        <section aria-label="Công việc thường dùng" className="space-y-3">
          <h2 className="text-title text-fg">Công việc thường dùng</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {work.map((section) => (
              <Link
                key={section.to}
                to={section.to}
                className="flex items-start gap-3 rounded-xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary">
                  <Icon name={section.icon} className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-title text-fg">{section.title}</span>
                  <span className="block text-body text-fg-secondary">{section.description}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {settings.length > 0 ? (
        <Panel title="Quản lý hiệp hội">
          <div className="flex flex-wrap gap-3">
            {settings.map((item) => (
              <Link key={item.to} to={item.to} className={buttonClassName('outline')}>
                {item.title}
              </Link>
            ))}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
