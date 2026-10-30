import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ErrorBlock, LoadingBlock } from '@/shared/ui';
import { platformApi } from '../api/platformApi';
import { platformErrorMessage } from '../model/platformErrors';
import { platformPaths } from '../platformPaths';

const loadOverview = (signal: AbortSignal) => platformApi.overview(signal);

/** Association counts read live from Platform; each card opens the association list. */
export function PlatformOverviewPanel() {
  const overview = useAsyncResource(loadOverview);
  const data = overview.data;
  if (overview.error)
    return (
      <ErrorBlock
        error={overview.error}
        message={platformErrorMessage(overview.error)}
        onRetry={overview.reload}
      />
    );
  if (!data) return <LoadingBlock rows={1} />;
  const cards = [
    { label: 'Tổng hiệp hội', value: data.totalTenants, status: '' },
    { label: 'Đang hoạt động', value: data.activeTenants, status: 'ACTIVE' },
    { label: 'Hết hạn trong 30 ngày', value: data.expiringWithin30Days, status: '' },
    { label: 'Đang khởi tạo', value: data.provisioningTenants, status: 'PROVISIONING' },
    { label: 'Đang tạm đình chỉ', value: data.suspendedTenants, status: 'SUSPENDED' },
  ];
  return (
    <section
      aria-label="Tình hình hiệp hội"
      className="sa-dashboard-overview grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
    >
      {cards.map((card) => (
        <Link
          key={card.label}
          to={
            card.status ? `${platformPaths.tenants}?status=${card.status}` : platformPaths.tenants
          }
          className="rounded-xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary"
        >
          <p className="text-body text-fg-secondary">{card.label}</p>
          <p className="mt-2 text-h2 font-semibold tabular-nums text-primary">
            {card.value.toLocaleString('vi-VN')}
            <span className="sa-dashboard-metric-unit">hiệp hội</span>
          </p>
        </Link>
      ))}
    </section>
  );
}
