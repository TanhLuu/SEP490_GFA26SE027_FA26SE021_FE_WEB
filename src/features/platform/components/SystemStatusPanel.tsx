import type { AppError } from '@/core/errors';
import { ErrorBlock, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import { ReloadButton } from '@/shared/ui/ReloadButton';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformErrorMessage } from '../model/platformErrors';
import {
  milliseconds,
  percent,
  serviceName,
  serviceState,
  summarizeHealth,
  uptime,
  type Health,
} from '../model/systemHealth';

interface SystemStatusPanelProps {
  data: Health | null;
  error: AppError | null;
  loading: boolean;
  onReload: () => void;
}

/** Current state of every service on the platform overview. */
export function SystemStatusPanel({ data, error, loading, onReload }: SystemStatusPanelProps) {
  const summary = data ? summarizeHealth(data) : null;
  return (
    <Panel
      title="Tình trạng hệ thống"
      description="Số liệu OpenTelemetry qua Prometheus trong 5 phút gần nhất, tự cập nhật sau mỗi 15 giây."
      actions={
        <ReloadButton variant="outline" disabled={loading} refreshing={loading} onClick={onReload}>
          Cập nhật
        </ReloadButton>
      }
    >
      {error ? (
        <ErrorBlock error={error} message={platformErrorMessage(error)} onRetry={onReload} />
      ) : !data || !summary ? (
        <LoadingBlock rows={3} />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge
                tone={summary.tone}
                label={
                  summary.tone === 'success'
                    ? 'Ổn định'
                    : summary.tone === 'danger'
                      ? 'Cần xử lý'
                      : 'Cần chú ý'
                }
              />
              <p className="text-body font-medium text-fg">{summary.headline}</p>
            </div>
            <p className="text-caption text-fg-muted">
              Kiểm tra lúc {formatDateTime(data.checkedAt)}
            </p>
          </div>

          <dl className="grid gap-4 sm:grid-cols-3">
            <Metric label="Dịch vụ gửi số liệu" value={`${summary.reporting}/${summary.total}`} />
            <Metric
              label="Độ trễ P95 cao nhất"
              value={
                summary.slowest?.p95Milliseconds != null
                  ? milliseconds(summary.slowest.p95Milliseconds)
                  : '—'
              }
              hint={summary.slowest ? serviceName(summary.slowest.service) : undefined}
            />
            <Metric
              label="Tỷ lệ lỗi 5xx cao nhất"
              value={
                summary.mostErrors?.errorRate != null ? percent(summary.mostErrors.errorRate) : '—'
              }
              hint={summary.mostErrors ? serviceName(summary.mostErrors.service) : undefined}
            />
          </dl>

          {data.services.length ? (
            <ul
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
              aria-label="Dịch vụ"
            >
              {data.services.map((row) => {
                const state = serviceState(row, data);
                return (
                  <li
                    key={row.service}
                    className="flex h-full flex-col gap-3 rounded-lg border border-border bg-surface p-4"
                  >
                    <span className="text-body font-semibold text-fg">
                      {serviceName(row.service)}
                    </span>
                    <StatusBadge tone={state.tone} label={state.label} />
                    <span className="grid grid-cols-2 gap-x-3 gap-y-1 text-caption">
                      <span className="text-fg-muted">P95</span>
                      <span className="text-right font-medium text-fg">
                        {row.p95Milliseconds === null ? '—' : milliseconds(row.p95Milliseconds)}
                      </span>
                      <span className="text-fg-muted">Lỗi 5xx</span>
                      <span className="text-right font-medium text-fg">
                        {row.errorRate === null ? '—' : percent(row.errorRate)}
                      </span>
                      <span className="text-fg-muted">Đã chạy</span>
                      <span className="text-right font-medium text-fg">
                        {uptime(row.uptimeSeconds)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className="text-caption text-fg-muted">
            Vượt ngưỡng khi độ trễ P95 trên {milliseconds(data.p95ThresholdMilliseconds)} hoặc tỷ lệ
            lỗi 5xx trên {percent(data.errorRateThreshold)}.
          </p>
        </div>
      )}
    </Panel>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-subtle px-4 py-3">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="mt-1 text-title font-semibold text-fg">{value}</dd>
      {hint ? <dd className="text-caption text-fg-secondary">{hint}</dd> : null}
    </div>
  );
}
