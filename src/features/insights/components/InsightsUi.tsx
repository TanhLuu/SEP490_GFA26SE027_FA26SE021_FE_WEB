import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, DataTable, Icon, SelectField, StatusBadge, TextField } from '@/shared/ui';
import { SideSheet } from '@/shared/ui/SideSheet';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { insightsApi, type ExportKind } from '../api/insightsApi';
import { useExportRequests } from '../model/useExportRequests';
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
function DateRangeFields({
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
          'Ngày tính theo giờ Việt Nam, tối đa 366 ngày.'
        ) : (
          <>
            Tính đến hết ngày đã chọn, tối đa 366 ngày. Khoảng ngày tính theo giờ Việt Nam; thời
            điểm hoạt động cũng hiển thị theo giờ Việt Nam (UTC+7).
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
    ? new Date(time).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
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
    </p>
  );
}

const TERMINAL = new Set(['READY', 'FAILED', 'EXPIRED']);
const POLL_MS = 3000;

const kindOf = (job: ExportStatus): ExportKind => (job.kind === 'AUDIT' ? 'audit' : 'report');
const nameOf = (job: ExportStatus) =>
  job.fileName ?? `${job.kind.toLowerCase()}-${job.id}.${(job.format ?? 'csv').toLowerCase()}`;

/** One exported file on a single line: name, time and status, a download while it has not expired. */
function ExportJobRow({ scope, initial }: { scope: InsightsScope; initial: ExportStatus }) {
  const [job, setJob] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const kind = kindOf(job);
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
      anchor.download = nameOf(job);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } else if (outcome.status === 'error') {
      setError(insightsErrorMessage(outcome.error));
    }
  }

  const status = exportStatusLabel(job.status);
  const detail =
    job.status === 'READY' && job.expiresAt
      ? `Tải được đến ${formatDateTime(job.expiresAt)}`
      : job.status === 'FAILED'
        ? 'Không tạo được tệp; hãy gửi yêu cầu mới.'
        : job.status === 'EXPIRED'
          ? 'Tệp đã hết hạn; hãy gửi yêu cầu mới.'
          : 'Đang tạo tệp…';
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <Icon name="document" className="h-4 w-4 shrink-0 text-fg-muted" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-medium" title={nameOf(job)}>
          {nameOf(job)}
        </p>
        <p className="text-caption text-fg-secondary">
          Yêu cầu lúc {formatDateTime(job.requestedAt)} · {detail}
        </p>
        {error ? <p className="text-caption text-danger">{error}</p> : null}
      </div>
      <StatusBadge {...status} />
      {job.status === 'READY' ? (
        <Button
          variant="outline"
          className="min-h-8 px-3 py-1"
          loading={download.pending}
          onClick={() => void save()}
        >
          Tải
        </Button>
      ) : null}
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

/**
 * The newest export on one line, with every earlier export of this scope in a side sheet; a file can be
 * downloaded again until it expires.
 */
export function ExportShelf({
  scope,
  latest,
  error,
}: {
  scope: InsightsScope;
  latest: ExportStatus | null;
  error: string | null;
}) {
  const [open, setOpen] = useState(false);
  const tenantKey = scope.type === 'tenant' ? scope.tenantId : null;
  const latestId = latest?.id;
  const loader = useCallback(
    (signal: AbortSignal) =>
      insightsApi.exports(
        tenantKey ? { type: 'tenant', tenantId: tenantKey } : { type: 'admin' },
        signal,
      ),
    // A new request reloads the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenantKey, latestId],
  );
  const history = useAsyncResource(loader);
  const listed = history.data ?? [];
  const jobs = latest && !listed.some((job) => job.id === latest.id) ? [latest, ...listed] : listed;
  const newest = jobs[0];
  if (!error && !newest) return null;
  return (
    <div className="flex flex-col gap-1">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {newest ? (
        <div className="flex flex-wrap items-center gap-x-3">
          <ul className="min-w-0 flex-1">
            <ExportJobRow key={newest.id} scope={scope} initial={newest} />
          </ul>
          {jobs.length > 1 ? (
            <Button variant="ghost" className="min-h-8 px-3 py-1" onClick={() => setOpen(true)}>
              Xem tất cả ({jobs.length})
            </Button>
          ) : null}
        </div>
      ) : null}
      <SideSheet
        open={open}
        title="Tệp đã xuất"
        subtitle="Các tệp bạn đã xuất gần đây. Tệp còn hạn có thể tải lại."
        onClose={() => setOpen(false)}
        width="lg"
      >
        <ul className="divide-y divide-border px-5">
          {jobs.map((job) => (
            <ExportJobRow key={job.id} scope={scope} initial={job} />
          ))}
        </ul>
      </SideSheet>
    </div>
  );
}

export function ExportRequests({
  scope,
  queue,
  controls,
  note,
  label = 'Yêu cầu xuất tệp',
  disabled = false,
}: {
  scope: InsightsScope;
  queue: (signal: AbortSignal) => Promise<ExportStatus>;
  controls?: React.ReactNode;
  note?: string;
  label?: string;
  disabled?: boolean;
}) {
  const exports = useExportRequests(queue);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        {controls}
        <Button
          disabled={disabled}
          loading={exports.pending}
          onClick={() => {
            if (!disabled) void exports.submit();
          }}
        >
          {label}
        </Button>
      </div>
      {note ? <Alert tone="warning">{note}</Alert> : null}
      <ExportShelf scope={scope} latest={exports.latest} error={exports.error} />
    </div>
  );
}
