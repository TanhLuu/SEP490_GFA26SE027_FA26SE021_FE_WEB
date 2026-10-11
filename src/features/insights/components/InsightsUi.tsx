import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, DataTable, SelectField, StatusBadge, TextField } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { insightsApi, type ExportKind } from '../api/insightsApi';
import {
  EXPORT_FORMATS,
  type ExportFormat,
  type ExportStatus,
  type InsightsScope,
  type MetricRow,
  type ReportCode,
  type ReportResult,
} from '../model/contracts';
import {
  AVAILABILITY_LABELS,
  defaultPeriodDays,
  exportStatusLabel,
  formatValue,
  insightsErrorMessage,
  METRIC_LABELS,
  SEMANTICS_LABELS,
  toPeriod,
} from '../model/insightsModel';

/** Quick ranges only edit the draft; the containing form applies them explicitly. */
export function DateRangeFields({
  from,
  to,
  onChange,
  error,
  compact = false,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  error?: string;
  compact?: boolean;
}) {
  const today = defaultPeriodDays(1);
  const presets = [
    { label: 'Hôm nay', range: today },
    { label: '7 ngày gần đây', range: defaultPeriodDays(7) },
    { label: '30 ngày gần đây', range: defaultPeriodDays(30) },
    { label: 'Tháng này', range: { from: `${today.to.slice(0, 7)}-01`, to: today.to } },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Chọn nhanh khoảng ngày"
      >
        <span className="text-caption text-fg-secondary">Chọn nhanh:</span>
        {presets.map((preset) => {
          const selected = from === preset.range.from && to === preset.range.to;
          return (
            <Button
              key={preset.label}
              type="button"
              variant={selected ? 'outline' : 'ghost'}
              aria-pressed={selected}
              onClick={() => onChange(preset.range)}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Từ ngày"
          type="date"
          value={from}
          onChange={(event) => onChange({ from: event.target.value, to })}
        />
        <TextField
          label="Đến ngày"
          type="date"
          value={to}
          error={error}
          onChange={(event) => onChange({ from, to: event.target.value })}
        />
      </div>
      <p className="text-caption text-fg-muted">
        {compact ? (
          'Ngày tính theo UTC, tối đa 366 ngày.'
        ) : (
          <>
            Tính đến hết ngày đã chọn, tối đa 366 ngày. Khoảng ngày tính theo giờ UTC; thời điểm
            hoạt động hiển thị theo giờ trên thiết bị của bạn.
          </>
        )}
      </p>
    </div>
  );
}

/** Inclusive date range; the Backend receives the half-open UTC period. */
export function PeriodControls({
  from,
  to,
  onApply,
  busy,
  compact = false,
}: {
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
  busy?: boolean;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState({ from, to });
  const [error, setError] = useState<string | null>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!toPeriod(draft.from, draft.to)) {
      setError(
        'Khoảng thời gian không hợp lệ (tối đa 366 ngày, ngày bắt đầu không sau ngày kết thúc).',
      );
      return;
    }
    setError(null);
    onApply(draft.from, draft.to);
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <DateRangeFields
        from={draft.from}
        to={draft.to}
        error={error ?? undefined}
        compact={compact}
        onChange={(range) => {
          setDraft(range);
          setError(null);
        }}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="outline" loading={busy}>
          Áp dụng
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            const reset = defaultPeriodDays(30);
            setDraft(reset);
            setError(null);
            onApply(reset.from, reset.to);
          }}
        >
          Đặt lại
        </Button>
      </div>
      {!compact ? (
        <p className="text-caption text-fg-muted">
          Chọn “Áp dụng” để xem số liệu theo khoảng ngày mới.
        </p>
      ) : null}
    </form>
  );
}

const rowKey = (row: MetricRow) => `${row.code}|${row.dimensionType}|${row.dimensionId ?? ''}`;

/**
 * Current window next to the Backend's immediately preceding window. Values are shown exactly as
 * returned: no client-side totals, deltas or mixing unrelated metrics.
 */
export function ReportTable({
  report,
  compact = false,
}: {
  report: ReportResult;
  compact?: boolean;
}) {
  if (report.availability === 'NOT_AVAILABLE' || report.current.length === 0) {
    return (
      <p className="text-body text-fg-secondary">
        Chưa có số liệu ghi nhận cho kỳ này. Điều này không có nghĩa là giá trị bằng 0.
      </p>
    );
  }
  const previous = new Map(report.previous.map((row) => [rowKey(row), row]));
  const showPrevious = report.previous.length > 0;
  return (
    <DataTable<MetricRow>
      caption={`Báo cáo ${report.code}`}
      rows={report.current}
      rowKey={rowKey}
      columns={[
        {
          header: 'Chỉ số',
          cell: (row) => (
            <div>
              <p className="font-semibold">{METRIC_LABELS[row.code] ?? row.code}</p>
              {!compact ? (
                <p className="text-caption text-fg-secondary">
                  {SEMANTICS_LABELS[row.semantics] ?? row.semantics}
                </p>
              ) : null}
            </div>
          ),
        },
        {
          header: 'Phân nhóm',
          hideOnMobile: true,
          cell: (row) =>
            row.dimensionType === 'NONE' ? '—' : (row.dimensionLabel ?? `${row.dimensionType}`),
        },
        {
          header: 'Kỳ này',
          align: 'right',
          cell: (row) => <strong>{formatValue(row.value, row.unit)}</strong>,
        },
        ...(showPrevious
          ? [
              {
                header: 'Kỳ trước',
                align: 'right' as const,
                hideOnMobile: true,
                cell: (row: MetricRow) => {
                  const before = previous.get(rowKey(row));
                  return before ? formatValue(before.value, before.unit) : '—';
                },
              },
            ]
          : []),
        ...(!compact
          ? [
              {
                header: 'Ghi nhận lúc',
                hideOnMobile: true,
                cell: (row: MetricRow) => formatDateTime(row.capturedAt) ?? '—',
              },
            ]
          : []),
      ]}
    />
  );
}

function formatPeriodDate(value: string, exclusiveEnd = false) {
  const time = Date.parse(value) - (exclusiveEnd ? 1 : 0);
  return Number.isFinite(time)
    ? new Date(time).toLocaleDateString('vi-VN', { timeZone: 'UTC' })
    : '—';
}

export function AvailabilityNote({
  report,
  compact = false,
}: {
  report: ReportResult;
  compact?: boolean;
}) {
  if (compact) {
    const oldest = report.current.reduce<string | null>(
      (value, row) => (value === null || row.capturedAt < value ? row.capturedAt : value),
      null,
    );
    return (
      <div className="flex flex-col gap-2 text-caption text-fg-secondary">
        <p>
          {AVAILABILITY_LABELS[report.availability]} · Khoảng ngày{' '}
          {formatPeriodDate(report.period.start)} – {formatPeriodDate(report.period.end, true)}
          {oldest ? ` · Cập nhật chậm nhất: ${formatDateTime(oldest)}` : ''}
        </p>
        {report.aggregationScope === 'SYNCED_TENANTS' ? (
          <>
            <p>Tổng hợp từ {report.sourceTenantCount ?? 0} hiệp hội có số liệu.</p>
            <details>
              <summary className="cursor-pointer text-primary">Lưu ý số liệu</summary>
              <p className="mt-2">
                Có thể chưa đủ mọi hiệp hội. Doanh nghiệp thuộc nhiều hiệp hội được tính ở từng hiệp
                hội. Không so sánh kỳ trước khi nguồn dữ liệu chưa tương đương.
              </p>
            </details>
          </>
        ) : null}
      </div>
    );
  }
  return (
    <p className="text-caption text-fg-secondary">
      {AVAILABILITY_LABELS[report.availability]} · Khoảng ngày{' '}
      {formatPeriodDate(report.period.start)} – {formatPeriodDate(report.period.end, true)}
      {report.current.length > 0
        ? ` · Nguồn cập nhật chậm nhất: ${formatDateTime(report.current.reduce((oldest, row) => (row.capturedAt < oldest ? row.capturedAt : oldest), report.current[0]?.capturedAt ?? report.period.end))}`
        : ''}
      {report.aggregationScope === 'SYNCED_TENANTS'
        ? ` · Tổng hợp từ ${report.sourceTenantCount ?? 0} hiệp hội đã có dữ liệu trong kỳ, có thể chưa đủ tất cả hiệp hội. Một doanh nghiệp tham gia nhiều hiệp hội được tính là hội viên ở từng hiệp hội. Chưa so sánh với kỳ trước vì dữ liệu đồng bộ có thể khác nhau.`
        : ''}
    </p>
  );
}

const TERMINAL = new Set(['READY', 'FAILED', 'EXPIRED']);
const POLL_MS = 3000;

/** One export job requested in this browser session (the Backend has no export history API). */
function ExportJobRow({
  scope,
  kind,
  initial,
}: {
  scope: InsightsScope;
  kind: ExportKind;
  initial: ExportStatus;
}) {
  const [job, setJob] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const download = useSubmitAction((signal) => insightsApi.download(scope, kind, job.id, signal));
  // Polling depends on the scope's identity by value, not on the object the parent re-creates.
  const tenantKey = scope.type === 'tenant' ? scope.tenantId : null;

  useEffect(() => {
    if (TERMINAL.has(job.status)) return;
    const controller = new AbortController();
    const current: InsightsScope = tenantKey
      ? { type: 'tenant', tenantId: tenantKey }
      : { type: 'admin' };
    timer.current = window.setTimeout(() => {
      insightsApi
        .exportStatus(current, kind, job.id, controller.signal)
        .then((next) => setJob(next))
        .catch((failure: unknown) => {
          if (!controller.signal.aborted) setError(insightsErrorMessage(failure));
        });
    }, POLL_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer.current);
    };
  }, [tenantKey, kind, job]);

  async function save() {
    setError(null);
    const outcome = await download.run();
    if (outcome.status === 'success') {
      const url = URL.createObjectURL(outcome.value.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download =
        outcome.value.fileName ??
        `${job.kind.toLowerCase()}-${job.id}.${(job.format ?? 'csv').toLowerCase()}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } else if (outcome.status === 'error') {
      setError(insightsErrorMessage(outcome.error));
    }
  }

  const status = exportStatusLabel(job.status);
  return (
    <li className="flex flex-col gap-2 rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body font-medium">
          {job.kind} · {job.format ?? 'CSV'} · {formatDateTime(job.requestedAt)}
        </span>
        <StatusBadge {...status} />
      </div>
      {job.status === 'READY' ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" loading={download.pending} onClick={() => void save()}>
            Tải tệp
          </Button>
          {job.expiresAt ? (
            <span className="text-caption text-fg-secondary">
              Hết hạn lúc {formatDateTime(job.expiresAt)}
            </span>
          ) : null}
        </div>
      ) : null}
      {job.status === 'FAILED' ? (
        <Alert tone="danger">
          Hệ thống không tạo được tệp cho yêu cầu này. Không có thông tin lý do chi tiết; bạn có thể
          gửi yêu cầu mới khi dữ liệu đã sẵn sàng.
        </Alert>
      ) : null}
      {job.status === 'EXPIRED' ? (
        <Alert tone="warning">
          Tệp đã hết hạn và không còn tải được. Gửi yêu cầu mới để lấy tệp.
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </li>
  );
}

/** Queue a report export and follow its real lifecycle: QUEUED → PROCESSING → READY / FAILED / EXPIRED. */
export function ReportExportPanel({
  scope,
  reportCode,
  period,
  disabled = false,
  note,
  label,
}: {
  scope: InsightsScope;
  reportCode: ReportCode;
  period: { start: string; end: string };
  disabled?: boolean;
  note?: string;
  label?: string;
}) {
  const [format, setFormat] = useState<ExportFormat>('CSV');
  return (
    <ExportRequests
      scope={scope}
      kind="report"
      disabled={disabled}
      note={note}
      label={label}
      controls={
        <div className="w-40">
          <SelectField
            label="Định dạng"
            value={format}
            options={EXPORT_FORMATS.map((value) => ({ value, label: value }))}
            onChange={(event) => setFormat(event.target.value as ExportFormat)}
          />
        </div>
      }
      queue={(signal) =>
        insightsApi.queueReportExport(scope, { reportCode, format, period }, signal)
      }
    />
  );
}

export function ExportRequests({
  scope,
  kind,
  queue,
  controls,
  note,
  label = 'Yêu cầu xuất tệp',
  disabled = false,
}: {
  scope: InsightsScope;
  kind: ExportKind;
  queue: (signal: AbortSignal) => Promise<ExportStatus>;
  controls?: React.ReactNode;
  note?: string;
  label?: string;
  disabled?: boolean;
}) {
  const [jobs, setJobs] = useState<ExportStatus[]>([]);
  const [error, setError] = useState<string | null>(null);
  const request = useSubmitAction(queue);
  async function submit() {
    if (disabled) return;
    setError(null);
    const outcome = await request.run();
    if (outcome.status === 'success') setJobs((current) => [outcome.value, ...current]);
    else if (outcome.status === 'error') setError(insightsErrorMessage(outcome.error));
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        {controls}
        <Button disabled={disabled} loading={request.pending} onClick={() => void submit()}>
          {label}
        </Button>
      </div>
      {note ? <Alert tone="warning">{note}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {jobs.length > 0 ? (
        <>
          <p className="text-caption text-fg-muted">
            Các yêu cầu trong phiên làm việc này (hệ thống chưa có lịch sử xuất tệp).
          </p>
          <ul className="flex flex-col gap-2">
            {jobs.map((job) => (
              <ExportJobRow key={job.id} scope={scope} kind={kind} initial={job} />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
