import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, platformTenantPath } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  DataTable,
  ErrorBlock,
  FilterChips,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { HealthTrendChart } from '../components/HealthTrendChart';
import { platformErrorMessage } from '../model/platformErrors';

interface HealthService {
  service: string;
  reporting: boolean;
  uptimeSeconds: number | null;
  p95Milliseconds: number | null;
  errorRate: number | null;
  lastReportAt: string | null;
}
interface Health {
  checkedAt: string;
  services: HealthService[];
}
interface HistoryPoint {
  at: string;
  p95Milliseconds: number | null;
  errorRate: number | null;
}
interface HealthHistory {
  range: string;
  stepSeconds: number;
  p95ThresholdMilliseconds: number;
  errorRateThreshold: number;
  services: { service: string; points: HistoryPoint[] }[];
}
type Range = '1h' | '24h' | '7d';
const RANGES: { value: Range; label: string }[] = [
  { value: '1h', label: '1 giờ' },
  { value: '24h', label: '24 giờ' },
  { value: '7d', label: '7 ngày' },
];
const load = (signal: AbortSignal) =>
  apiRequest<Health>(platformTenantPath('/api/admin/platform/system-health'), {
    authenticated: true,
    signal,
  });
const milliseconds = (value: number) =>
  `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} ms`;
const percent = (value: number) =>
  `${(value * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
const names: Record<string, string> = {
  gateway: 'Cổng API',
  'iam-service': 'Tài khoản',
  'platform-tenant-service': 'Nền tảng và hiệp hội',
  'company-membership-service': 'Doanh nghiệp và hội viên',
  'community-event-service': 'Cộng đồng và sự kiện',
  'b2b-networking-service': 'Giao thương',
  'billing-payment-service': 'Thanh toán',
  'notification-service': 'Thông báo',
  'insights-audit-service': 'Báo cáo và nhật ký',
  'ai-service': 'Trợ lý AI',
};
const duration = (value: number | null) =>
  value === null ? '—' : `${Math.floor(value / 3600)} giờ ${Math.floor((value % 3600) / 60)} phút`;

export function SystemHealthPage() {
  const health = useAsyncResource(load);
  const reload = health.reload;
  useEffect(() => {
    const timer = window.setInterval(reload, 15000);
    return () => window.clearInterval(timer);
  }, [reload]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Sức khỏe hệ thống"
        description="Số liệu OpenTelemetry từ các dịch vụ, tổng hợp qua Prometheus. Tự cập nhật sau mỗi 15 giây."
      />
      <Panel
        title="Dịch vụ đang vận hành"
        description="P95 và tỷ lệ lỗi HTTP 5xx trong 5 phút gần nhất; chưa có lượt đo sẽ hiện dấu gạch."
      >
        {health.error ? (
          <ErrorBlock
            error={health.error}
            message={platformErrorMessage(health.error)}
            onRetry={reload}
          />
        ) : !health.data ? (
          <LoadingBlock rows={4} />
        ) : (
          <>
            <DataTable<HealthService>
              caption="Sức khỏe theo dịch vụ"
              rows={health.data.services}
              rowKey={(row) => row.service}
              columns={[
                { header: 'Dịch vụ', cell: (row) => names[row.service] ?? row.service },
                {
                  header: 'Trạng thái',
                  cell: (row) => (
                    <StatusBadge
                      tone={row.reporting ? 'success' : 'warning'}
                      label={row.reporting ? 'Đang gửi số liệu' : 'Chưa nhận số liệu mới'}
                    />
                  ),
                },
                { header: 'Thời gian chạy', cell: (row) => duration(row.uptimeSeconds) },
                {
                  header: 'Độ trễ P95',
                  cell: (row) =>
                    row.p95Milliseconds === null ? '—' : milliseconds(row.p95Milliseconds),
                },
                {
                  header: 'Tỷ lệ lỗi 5xx',
                  cell: (row) => (row.errorRate === null ? '—' : percent(row.errorRate)),
                },
                {
                  header: 'Nhận lần cuối',
                  cell: (row) => (row.lastReportAt ? formatDateTime(row.lastReportAt) : '—'),
                },
              ]}
            />
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-caption text-fg-muted">
                Kiểm tra lúc {formatDateTime(health.data.checkedAt)}
              </p>
              <ReloadButton
                variant="outline"
                disabled={health.status === 'loading'}
                onClick={reload}
                refreshing={health.status === 'loading'}
              >
                Cập nhật
              </ReloadButton>
            </div>
          </>
        )}
      </Panel>
      <HealthTrends services={(health.data?.services ?? []).map((row) => row.service)} />
    </div>
  );
}

function HealthTrends({ services }: { services: string[] }) {
  const [range, setRange] = useState<Range>('24h');
  const [selected, setSelected] = useState('');
  const loadHistory = useCallback(
    (signal: AbortSignal) =>
      apiRequest<HealthHistory>(platformTenantPath('/api/admin/platform/system-health/history'), {
        authenticated: true,
        signal,
        query: { range },
      }),
    [range],
  );
  const history = useAsyncResource(loadHistory);
  const series = history.data?.services ?? [];
  const limit = history.data?.p95ThresholdMilliseconds ?? 0;
  // Default to a service that went above the P95 threshold in this range, otherwise the first one.
  const fallback =
    series.find((row) => row.points.some((point) => (point.p95Milliseconds ?? 0) > limit)) ??
    series[0];
  const current = series.find((row) => row.service === selected) ?? fallback;
  const options = (series.length ? series.map((row) => row.service) : services).map((service) => ({
    value: service,
    label: names[service] ?? service,
  }));
  return (
    <Panel
      title="Diễn biến theo thời gian"
      description="Độ trễ P95 và tỷ lệ lỗi 5xx theo từng mốc; đường đứt là ngưỡng, đoạn vượt ngưỡng tô đỏ, chỗ trống là chưa có lượt đo."
    >
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <FilterChips
          label="Khoảng thời gian"
          options={RANGES}
          value={range}
          onChange={(value) => setRange(value as Range)}
        />
        <div className="min-w-56">
          <SelectField
            label="Dịch vụ"
            options={options}
            value={current?.service ?? ''}
            onChange={(event) => setSelected(event.target.value)}
          />
        </div>
      </div>
      {history.error ? (
        <ErrorBlock
          error={history.error}
          message={platformErrorMessage(history.error)}
          onRetry={history.reload}
        />
      ) : !history.data ? (
        <LoadingBlock rows={3} />
      ) : !current ? (
        <p className="text-body text-fg-muted">Chưa có dịch vụ nào được cấu hình giám sát.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <HealthTrendChart
            title="Độ trễ P95"
            points={current.points.map((point) => ({ at: point.at, value: point.p95Milliseconds }))}
            threshold={history.data.p95ThresholdMilliseconds}
            format={milliseconds}
            thresholdLabel={`Ngưỡng ${milliseconds(history.data.p95ThresholdMilliseconds)}`}
          />
          <HealthTrendChart
            title="Tỷ lệ lỗi 5xx"
            points={current.points.map((point) => ({ at: point.at, value: point.errorRate }))}
            threshold={history.data.errorRateThreshold}
            format={percent}
            thresholdLabel={`Ngưỡng ${percent(history.data.errorRateThreshold)}`}
          />
        </div>
      )}
    </Panel>
  );
}
