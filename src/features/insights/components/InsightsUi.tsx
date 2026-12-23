import { useCallback, useEffect, useRef, useState } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Button, Icon, StatusBadge } from '@/shared/ui';
import { SideSheet } from '@/shared/ui/SideSheet';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { insightsApi } from '../api/insightsApi';
import { type ExportStatus, type InsightsScope } from '../model/contracts';
import { exportStatusLabel, insightsErrorMessage } from '../model/insightsModel';

const TERMINAL = new Set(['READY', 'FAILED', 'EXPIRED']);
const POLL_MS = 3000;

const nameOf = (job: ExportStatus) =>
  job.fileName ?? `${job.kind.toLowerCase()}-${job.id}.${(job.format ?? 'xlsx').toLowerCase()}`;

/** One exported file on a single line: name, time and status, a download while it has not expired. */
function ExportJobRow({ scope, initial }: { scope: InsightsScope; initial: ExportStatus }) {
  const [job, setJob] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const download = useSubmitAction((signal) => insightsApi.download(scope, job.id, signal));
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
        .exportStatus(current, job.id, controller.signal)
        .then((next) => setJob(next))
        .catch((failure: unknown) => {
          if (!controller.signal.aborted) setError(insightsErrorMessage(failure));
        });
    }, POLL_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer.current);
    };
  }, [tenantKey, job]);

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
        ? 'Hãy xuất lại'
        : job.status === 'EXPIRED'
          ? 'Xuất lại nếu cần'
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

/**
 * "Tệp đã xuất" button beside the export button; its side sheet lists every export of this scope and opens by itself
 * after a new request, where the file can be downloaded as soon as it is ready.
 */
export function ExportedFiles({
  scope,
  latest,
}: {
  scope: InsightsScope;
  latest: ExportStatus | null;
}) {
  const latestId = latest?.id;
  const [open, setOpen] = useState(false);
  const [shownId, setShownId] = useState(latestId);
  if (latestId !== shownId) {
    setShownId(latestId);
    setOpen(true);
  }
  const tenantKey = scope.type === 'tenant' ? scope.tenantId : null;
  const loader = useCallback(
    (signal: AbortSignal) =>
      insightsApi.exports(
        tenantKey ? { type: 'tenant', tenantId: tenantKey } : { type: 'admin' },
        signal,
      ),
    [tenantKey],
  );
  // A new request reloads the list.
  const history = useAsyncResource(loader, latestId);
  const listed = history.data ?? [];
  const jobs = latest && !listed.some((job) => job.id === latest.id) ? [latest, ...listed] : listed;
  if (jobs.length === 0) return null;
  return (
    <>
      <Button
        variant="ghost"
        onClick={() => {
          history.reload();
          setOpen(true);
        }}
      >
        Tệp đã xuất ({jobs.length})
      </Button>
      <SideSheet
        open={open}
        title="Tệp đã xuất"
        subtitle="Các tệp bạn đã xuất gần đây. Tệp còn hạn có thể tải lại."
        onClose={() => setOpen(false)}
        width="lg"
      >
        <ul className="divide-y divide-border">
          {jobs.map((job) => (
            <ExportJobRow key={job.id} scope={scope} initial={job} />
          ))}
        </ul>
      </SideSheet>
    </>
  );
}
