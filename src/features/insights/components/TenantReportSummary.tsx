import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, Panel } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { insightsApi } from '../api/insightsApi';
import type { PeriodFilter, ReportCode } from '../model/contracts';
import {
  formatValue,
  insightsErrorMessage,
  METRIC_LABELS,
  REPORT_LABELS,
} from '../model/insightsModel';
import { insightsPaths } from '../insightsPaths';

const HIGHLIGHTS: Partial<Record<ReportCode, string[]>> = {
  MEMBERSHIP: ['MEMBERSHIP_ACTIVE', 'MEMBERSHIP_CREATED', 'MEMBERSHIP_SUSPENDED'],
  EVENT_AND_COMMUNICATION: ['EVENT_CREATED', 'ATTENDANCE_RECORDED', 'CONTENT_PUBLISHED'],
  TRADE_PROMOTION: ['BUSINESS_NEEDS', 'CONNECTIONS', 'OUTCOMES'],
  PAYMENT: ['PAYMENT_COLLECTED', 'INVOICE_PAID', 'INVOICE_UNPAID'],
};

/** Only display source totals; never add dimensional rows or fill absent metrics with zero. */
export function TenantReportSummary({
  tenantId,
  code,
  period,
  range,
}: {
  tenantId: string;
  code: ReportCode;
  period: PeriodFilter;
  range: { from: string; to: string };
}) {
  const { start, end } = period;
  const loader = useCallback(
    (signal: AbortSignal) =>
      insightsApi.report({ type: 'tenant', tenantId }, code, { start, end }, signal),
    [tenantId, code, start, end],
  );
  const resource = useAsyncResource(loader);
  const data = resource.data;
  const totals =
    data?.availability === 'NOT_AVAILABLE'
      ? []
      : (data?.current ?? []).filter((row) => row.dimensionType === 'NONE');
  const codes = HIGHLIGHTS[code] ?? [];
  const metrics = [...totals]
    .sort((a, b) => {
      const rank = (key: string) => (codes.includes(key) ? codes.indexOf(key) : codes.length);
      return rank(a.code) - rank(b.code);
    })
    .slice(0, 3);
  const oldest = totals.reduce<string | null>(
    (time, row) => (time === null || row.capturedAt < time ? row.capturedAt : time),
    null,
  );
  return (
    <Panel
      title={REPORT_LABELS[code]}
      actions={
        <Link
          className="text-body text-primary underline"
          to={`${insightsPaths.report(code)}?${new URLSearchParams(range)}`}
        >
          Xem báo cáo
        </Link>
      }
    >
      {resource.status === 'loading' && !data ? <LoadingBlock label="Đang tải số liệu…" /> : null}
      {resource.status === 'error' ? (
        <div className="space-y-2">
          <Alert tone="danger">{insightsErrorMessage(resource.error)}</Alert>
          <Button variant="outline" onClick={resource.reload}>
            Thử lại
          </Button>
        </div>
      ) : null}
      {data && metrics.length ? (
        <dl className="grid gap-4 sm:grid-cols-3">
          {metrics.map((metric) => {
            const previous = data.previous.find(
              (item) =>
                item.code === metric.code &&
                item.dimensionType === metric.dimensionType &&
                item.dimensionId === metric.dimensionId,
            );
            return (
              <div key={metric.code} className="min-w-0 rounded-md bg-subtle p-4">
                <dt className="text-caption text-fg-secondary">
                  {METRIC_LABELS[metric.code] ?? metric.code}
                </dt>
                <dd className="mt-2 break-words text-h2 font-bold text-fg">
                  {formatValue(metric.value, metric.unit)}
                </dd>
                {previous ? (
                  <dd className="mt-1 text-caption text-fg-secondary">
                    Kỳ trước: <span>{formatValue(previous.value, previous.unit)}</span>
                  </dd>
                ) : null}
              </div>
            );
          })}
        </dl>
      ) : data ? (
        <p className="text-body text-fg-secondary">
          {data.current.length > 0 && data.availability !== 'NOT_AVAILABLE'
            ? 'Có số liệu theo nhóm. Mở báo cáo để xem chi tiết.'
            : 'Chưa có số liệu ghi nhận cho kỳ này. Điều này không có nghĩa là giá trị bằng 0.'}
        </p>
      ) : null}
      {oldest ? (
        <p className="text-caption text-fg-secondary">
          Nguồn cập nhật lúc {formatDateTime(oldest)}. So sánh với khoảng thời gian liền trước cùng
          độ dài.
        </p>
      ) : null}
    </Panel>
  );
}
