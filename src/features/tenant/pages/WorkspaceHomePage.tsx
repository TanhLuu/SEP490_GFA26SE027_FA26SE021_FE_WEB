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
                value: `${formatMoney(current.data.planVersion.priceAmount, current.data.planVersion.currency) ?? ''} / ${billingPeriodLabel(current.data.planVersion.billingPeriod).toLowerCase()}`,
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
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Không gian hiệp hội"
        description="Quản lý hồ sơ, cấu hình và gói dịch vụ của hiệp hội."
      />
      {staff ? (
        <Alert>Các chức năng được cấp quyền nằm trong menu hiệp hội.</Alert>
      ) : (
        <WithTenant>{(tenantId) => <Overview tenantId={tenantId} />}</WithTenant>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(staff ? [] : SECTIONS).map((section) => (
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
    </div>
  );
}
