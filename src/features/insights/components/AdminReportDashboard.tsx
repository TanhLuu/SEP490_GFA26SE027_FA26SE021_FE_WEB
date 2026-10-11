import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { platformApi } from '@/features/platform/api/platformApi';
import type { TenantSummary } from '@/features/platform/model/contracts';
import {
  tenantStatus,
  TENANT_STATUSES,
  subscriptionStatus,
} from '@/features/platform/model/labels';
import { platformPaths } from '@/features/platform/platformPaths';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { insightsApi } from '../api/insightsApi';
import { readReportTenantNames } from '../api/reportTenantNamesApi';
import type {
  MetricRow,
  PeriodFilter,
  ReportCode,
  ReportResult,
  TenantReportBreakdown,
} from '../model/contracts';
import {
  formatValue,
  insightsErrorMessage,
  METRIC_LABELS,
  REPORT_LABELS,
  SEMANTICS_LABELS,
} from '../model/insightsModel';
import { AvailabilityNote, ReportTable } from './InsightsUi';

const HIGHLIGHTS: Partial<Record<ReportCode, string[]>> = {
  PLATFORM: ['TENANTS_TOTAL', 'TENANTS_ACTIVE', 'SUBSCRIPTIONS_ACTIVE'],
  MEMBERSHIP: ['MEMBERSHIP_ACTIVE', 'MEMBERSHIP_CREATED', 'MEMBERSHIP_SUSPENDED'],
  EVENT_AND_COMMUNICATION: [
    'EVENT_TOTAL',
    'EVENT_CREATED',
    'ATTENDANCE_RECORDED',
    'SURVEY_RESPONSES',
  ],
  TRADE_PROMOTION: ['CONNECTIONS', 'TRADE_OPPORTUNITIES', 'MEETINGS', 'OUTCOMES'],
};
const dayLabel = (value: string) =>
  new Date(value).toLocaleDateString('vi-VN', { timeZone: 'UTC' });

/** A platform report is a platform total or a server aggregate, never a client sum of tenant APIs. */
export function AdminReportDashboard({
  code,
  period,
  onExportState,
}: {
  code: ReportCode;
  period: PeriodFilter;
  onExportState: (key: string, state: 'loading' | 'empty' | 'error' | 'ready') => void;
}) {
  const { start, end } = period;
  const loader = useCallback(
    (signal: AbortSignal) => insightsApi.report({ type: 'admin' }, code, { start, end }, signal),
    [code, start, end],
  );
  const resource = useAsyncResource(loader);
  const [directoryStatus, setDirectoryStatus] = useState('');
  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);
  const requestKey = `${code}:${period.start}:${period.end}`;
  useEffect(() => {
    const data = resource.data;
    const hasTotals = data?.current.some((row) =>
      code === 'PLATFORM' ? row.dimensionType === 'NONE' : row.dimensionType === 'OTHER',
    );
    const state =
      resource.status === 'error'
        ? 'error'
        : resource.status === 'loading'
          ? 'loading'
          : data?.availability !== 'NOT_AVAILABLE' && hasTotals
            ? 'ready'
            : 'empty';
    onExportState(requestKey, state);
  }, [requestKey, code, resource.status, resource.data, onExportState]);

  if (resource.status === 'error' && !resource.data)
    return (
      <ErrorBlock
        error={resource.error}
        message={insightsErrorMessage(resource.error)}
        onRetry={resource.reload}
      />
    );
  if (!resource.data) return <LoadingBlock label="Đang tải thống kê nền tảng…" />;
  const report = resource.data;
  const totals = report.current.filter((row) =>
    code === 'PLATFORM' ? row.dimensionType === 'NONE' : row.dimensionType === 'OTHER',
  );
  const highlightCodes = HIGHLIGHTS[code] ?? [];
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={
          code === 'PLATFORM' ? 'Tình hình nền tảng' : `${REPORT_LABELS[code]} trên toàn nền tảng`
        }
        actions={
          <Button
            variant="outline"
            disabled={resource.status === 'loading'}
            onClick={resource.reload}
          >
            {resource.status === 'loading' ? 'Đang tải số liệu…' : 'Tải lại số liệu'}
          </Button>
        }
      >
        {resource.status === 'error' ? (
          <Alert tone="danger">{insightsErrorMessage(resource.error)}</Alert>
        ) : null}
        <AvailabilityNote report={report} compact />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {highlightCodes.map((metricCode) => {
            const metric = totals.find((row) => row.code === metricCode);
            const previous = report.previous.find(
              (row) => row.code === metricCode && row.dimensionType === 'NONE',
            );
            const difference = metric && previous ? metric.value - previous.value : null;
            return (
              <article
                key={metricCode}
                className="flex flex-col gap-2 rounded-lg border border-border bg-canvas p-4"
              >
                <h3 className="text-body font-medium text-fg-secondary">
                  {METRIC_LABELS[metricCode] ?? metricCode}
                </h3>
                <strong className="text-display text-fg">
                  {metric ? formatValue(metric.value, metric.unit) : '—'}
                </strong>
                <p className="text-caption text-fg-secondary">
                  {metric
                    ? (SEMANTICS_LABELS[metric.semantics] ?? metric.semantics)
                    : 'Chưa có số liệu cho kỳ này'}
                </p>
                {difference !== null ? (
                  <p className="text-caption text-fg-secondary">
                    So với kỳ trước: {difference > 0 ? '+' : ''}
                    {difference.toLocaleString('vi-VN')}
                  </p>
                ) : null}
                {code === 'PLATFORM' ? (
                  <a
                    href="#platform-associations"
                    className="text-caption text-primary hover:underline"
                    onClick={() =>
                      setDirectoryStatus(metricCode === 'TENANTS_ACTIVE' ? 'ACTIVE' : '')
                    }
                  >
                    {metricCode === 'TENANTS_ACTIVE'
                      ? 'Xem hiệp hội đang hoạt động'
                      : metricCode === 'SUBSCRIPTIONS_ACTIVE'
                        ? 'Xem kỳ đăng ký của hiệp hội'
                        : 'Xem danh sách hiệp hội'}
                  </a>
                ) : metric ? (
                  <a
                    href="#platform-report-details"
                    className="text-caption text-primary hover:underline"
                    aria-label={`Xem chi tiết ${METRIC_LABELS[metricCode] ?? metricCode}`}
                    onClick={() => setSelectedMetric(metricCode)}
                  >
                    Xem chi tiết
                  </a>
                ) : null}
              </article>
            );
          })}
        </div>
        <details>
          <summary className="cursor-pointer text-body text-primary">Xem toàn bộ chỉ số</summary>
          <div className="mt-3">
            <ReportTable report={report} compact />
          </div>
        </details>
      </Panel>
      {report.current.length ? (
        <div id="platform-report-details">
          <ReportDetails
            key={`${code}:${report.current.map((x) => x.code).join(',')}`}
            report={report}
            selectedMetric={selectedMetric}
            onMetricChange={setSelectedMetric}
          />
        </div>
      ) : null}
      {code === 'PLATFORM' ? (
        <TenantDirectory
          key={directoryStatus}
          status={directoryStatus}
          onStatusChange={setDirectoryStatus}
        />
      ) : null}
    </div>
  );
}

function ReportDetails({
  report,
  selectedMetric,
  onMetricChange,
}: {
  report: ReportResult;
  selectedMetric: string | null;
  onMetricChange: (code: string) => void;
}) {
  const metrics = report.current.filter(
    (row) => row.dimensionType === 'NONE' || row.dimensionType === 'OTHER',
  );
  const code =
    metrics.find((row) => row.code === selectedMetric)?.code ??
    HIGHLIGHTS[report.code as ReportCode]?.find((key) => metrics.some((row) => row.code === key)) ??
    metrics[0]?.code ??
    '';
  const metric = metrics.find((row) => row.code === code);
  const points = (report.trend ?? []).filter((point) => point.code === code);
  const max = Math.max(1, ...points.map((point) => point.value));
  return (
    <Panel title="Chi tiết số liệu">
      <div className="max-w-md">
        <SelectField
          label="Chỉ số cần xem"
          value={code}
          options={metrics.map((row) => ({
            value: row.code,
            label: METRIC_LABELS[row.code] ?? row.code,
          }))}
          onChange={(event) => onMetricChange(event.target.value)}
        />
      </div>
      <h3 className="text-body font-semibold">Theo ngày</h3>
      <p className="text-caption text-fg-secondary">
        {metric?.semantics === 'CURRENT_STATE_AT_CAPTURE'
          ? 'Trạng thái ghi nhận trong ngày, không cộng dồn.'
          : 'Phát sinh trong ngày; thiếu dữ liệu không có nghĩa là 0.'}
      </p>
      {points.length > 0 ? (
        <div
          role="region"
          aria-label={`Biểu đồ ${METRIC_LABELS[code] ?? code}`}
          className="max-h-96 overflow-y-auto"
        >
          <ul className="flex flex-col gap-3">
            {points.map((point) => (
              <li key={`${point.start}:${point.end}`} className="grid gap-1">
                <div className="flex flex-wrap justify-between gap-2 text-caption">
                  <span>{dayLabel(point.start)}</span>
                  <strong>
                    {formatValue(point.value, metric?.unit ?? 'COUNT')}
                    {report.aggregationScope === 'SYNCED_TENANTS'
                      ? ` · ${point.sourceTenantCount} hiệp hội có số liệu`
                      : ''}
                  </strong>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(Math.max(0, point.value) / max) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-body text-fg-secondary">Chưa có lịch sử theo ngày.</p>
      )}
      {report.aggregationScope === 'SYNCED_TENANTS' ? (
        <>
          <p className="text-caption text-fg-muted">
            Nguồn dữ liệu giữa các ngày có thể khác nhau; biến động tổng số chưa chắc là tăng trưởng
            thực tế.
          </p>
          <TenantBreakdown
            key={code}
            report={report}
            metricCode={code}
            unit={metric?.unit ?? 'COUNT'}
          />
        </>
      ) : null}
    </Panel>
  );
}

function sortedBreakdown(source: readonly TenantReportBreakdown[], metricCode: string) {
  return [...source].sort((a, b) => {
    const left = a.metrics.find((x) => x.code === metricCode)?.value;
    const right = b.metrics.find((x) => x.code === metricCode)?.value;
    return (right ?? -Infinity) - (left ?? -Infinity) || a.tenantId.localeCompare(b.tenantId);
  });
}

function TenantBreakdown({
  report,
  metricCode,
  unit,
}: {
  report: ReportResult;
  metricCode: string;
  unit: string;
}) {
  const [page, setPage] = useState(1);
  const [selectedTenant, setSelectedTenant] = useState<string | null>(null);
  const rows = useMemo(
    () => sortedBreakdown(report.tenantBreakdown ?? [], metricCode),
    [report.tenantBreakdown, metricCode],
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)));
  const visible = rows.slice((currentPage - 1) * 10, currentPage * 10);
  const key = visible.map((row) => row.tenantId).join(',');
  const loader = useCallback(
    (signal: AbortSignal) => readReportTenantNames(key ? key.split(',') : [], signal),
    [key],
  );
  const names = useAsyncResource(loader);
  const name = (id: string) =>
    names.data?.[id] ??
    (names.status === 'loading' ? 'Đang tải tên hiệp hội…' : 'Chưa lấy được tên hiệp hội');
  const largest = Math.max(
    1,
    ...rows.map((row) => row.metrics.find((x) => x.code === metricCode)?.value ?? 0),
  );
  const detail = rows.find((row) => row.tenantId === selectedTenant);
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-body font-semibold">Số liệu theo từng hiệp hội</h3>
      {!rows.length ? (
        <EmptyBlock
          title="Chưa có dữ liệu chi tiết theo hiệp hội"
          description="Tổng số vẫn hiển thị phía trên."
        />
      ) : (
        <>
          <DataTable<TenantReportBreakdown>
            caption="Phân bổ chỉ số theo hiệp hội"
            rows={visible}
            rowKey={(row) => row.tenantId}
            columns={[
              {
                header: 'Hiệp hội',
                cell: (row) => <span className="font-medium">{name(row.tenantId)}</span>,
              },
              {
                header: METRIC_LABELS[metricCode] ?? metricCode,
                cell: (row) => {
                  const metric = row.metrics.find((x) => x.code === metricCode);
                  return metric ? (
                    <div className="flex min-w-32 flex-col gap-1">
                      <strong>{formatValue(metric.value, unit)}</strong>
                      <div className="h-2 rounded-full bg-canvas" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(Math.max(0, metric.value) / largest) * 100}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <span>Chưa có số liệu</span>
                  );
                },
              },
              {
                header: 'Cập nhật lúc',
                cell: (row) =>
                  formatDateTime(row.metrics.find((x) => x.code === metricCode)?.capturedAt) ?? '—',
              },
              {
                header: 'Chi tiết',
                cell: (row) => (
                  <Button
                    variant="ghost"
                    onClick={() => setSelectedTenant(row.tenantId)}
                    aria-label={`Xem số liệu ${name(row.tenantId)}`}
                  >
                    Xem số liệu
                  </Button>
                ),
              },
            ]}
          />
          <Pagination
            page={currentPage}
            totalPages={Math.ceil(rows.length / 10)}
            totalCount={rows.length}
            onPageChange={(next) => {
              setPage(next);
              setSelectedTenant(null);
            }}
          />
          {detail ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-body font-semibold">Số liệu: {name(detail.tenantId)}</h4>
                <Button variant="ghost" onClick={() => setSelectedTenant(null)}>
                  Ẩn chi tiết
                </Button>
              </div>
              <DataTable<MetricRow>
                caption="Chỉ số của hiệp hội trong kỳ đã chọn"
                rows={detail.metrics}
                rowKey={(row) => row.code}
                columns={[
                  { header: 'Chỉ số', cell: (row) => METRIC_LABELS[row.code] ?? row.code },
                  { header: 'Giá trị', cell: (row) => formatValue(row.value, row.unit) },
                  {
                    header: 'Ý nghĩa',
                    cell: (row) => SEMANTICS_LABELS[row.semantics] ?? row.semantics,
                  },
                  { header: 'Ghi nhận lúc', cell: (row) => formatDateTime(row.capturedAt) ?? '—' },
                ]}
              />
              <Link
                to={platformPaths.tenant(detail.tenantId)}
                className="text-body text-primary hover:underline"
              >
                Mở hồ sơ hiệp hội
              </Link>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function TenantDirectory({
  status,
  onStatusChange: setStatus,
}: {
  status: string;
  onStatusChange: (value: string) => void;
}) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenants({ page, pageSize: 20, status: status || undefined }, signal),
    [page, status],
  );
  const directory = useAsyncResource(loader);
  return (
    <div id="platform-associations">
      <Panel
        title="Hiệp hội trên nền tảng"
        description="Trạng thái và kỳ đăng ký hiện tại, không theo khoảng ngày báo cáo."
        actions={
          <Button
            variant="outline"
            disabled={directory.status === 'loading'}
            onClick={directory.reload}
          >
            Tải lại danh sách
          </Button>
        }
      >
        <div className="max-w-sm">
          <SelectField
            label="Trạng thái hiệp hội"
            value={status}
            placeholder="Tất cả trạng thái"
            options={TENANT_STATUSES.map((value) => ({ value, label: tenantStatus(value).label }))}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          />
        </div>
        {directory.status === 'error' ? (
          <ErrorBlock
            error={directory.error}
            message="Chưa tải được danh sách hiệp hội."
            onRetry={directory.reload}
          />
        ) : !directory.data ? (
          <LoadingBlock label="Đang tải hiệp hội…" />
        ) : !directory.data.items.length ? (
          <EmptyBlock title="Không có hiệp hội khớp bộ lọc" />
        ) : (
          <>
            <DataTable<TenantSummary>
              caption="Danh sách hiệp hội hiện tại"
              rows={directory.data.items}
              rowKey={(row) => row.tenantId}
              columns={[
                {
                  header: 'Hiệp hội',
                  cell: (row) => (
                    <Link
                      to={platformPaths.tenant(row.tenantId)}
                      className="font-medium text-primary hover:underline"
                    >
                      {row.legalName}
                    </Link>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...tenantStatus(row.status)} />,
                },
                {
                  header: 'Gói đăng ký hiện tại',
                  cell: (row) =>
                    row.currentSubscription ? (
                      <>
                        <StatusBadge {...subscriptionStatus(row.currentSubscription.status)} />
                        <p className="text-caption">
                          {formatDateTime(row.currentSubscription.startsAt)} –{' '}
                          {formatDateTime(row.currentSubscription.endsAt)}
                        </p>
                      </>
                    ) : (
                      'Chưa có kỳ đăng ký'
                    ),
                },
                {
                  header: 'Chi tiết',
                  cell: (row) => (
                    <Link
                      to={platformPaths.tenant(row.tenantId)}
                      className="text-primary hover:underline"
                      aria-label={`Xem hồ sơ ${row.legalName}`}
                    >
                      Xem hồ sơ
                    </Link>
                  ),
                },
              ]}
            />
            <Pagination
              page={directory.data.page}
              totalPages={directory.data.totalPages}
              totalCount={directory.data.totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </Panel>
    </div>
  );
}
