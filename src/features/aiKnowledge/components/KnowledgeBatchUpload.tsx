import { useEffect, useRef, useState } from 'react';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import { fileCountMessage } from '@/shared/utils/fileMessages';
import { limitsText, type KnowledgeLimits } from '../model/knowledgeContracts';
import { fileProblem, uploadFailure } from '../model/knowledgeErrors';

interface UploadItem {
  file: File;
  title: string;
  status: 'queued' | 'sending' | 'done' | 'failed';
  /** Why the file was not accepted. */
  reason?: string;
}
const STATUS_TEXT: Record<UploadItem['status'], string> = {
  queued: 'Chờ tải',
  sending: 'Đang xử lý',
  done: 'Đã tải thành công',
  failed: 'Chưa tải được',
};

/** Sends the chosen files one by one. A refused file keeps its reason and does not stop the others. */
export function KnowledgeBatchUpload({
  limits,
  remaining,
  blocked,
  upload,
  refresh,
  finished,
  close,
}: {
  limits: KnowledgeLimits;
  remaining: number;
  blocked: boolean;
  upload: (body: FormData, signal: AbortSignal) => Promise<unknown>;
  refresh: () => void;
  /** Every chosen file was stored. */
  finished: (count: number) => void;
  close: () => void;
}) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  const count = (status: UploadItem['status']) =>
    items.filter((item) => item.status === status).length;
  const queued = count('queued');
  const done = count('done');
  const failed = count('failed');

  const tooManyFiles = fileCountMessage(
    remaining,
    'mỗi hiệp hội',
    `${limits.maxDocumentsPerTenant} tệp`,
  );

  function select(files: FileList | null) {
    const next = Array.from(files ?? [], (file): UploadItem => {
      const reason = fileProblem(file, limits);
      return {
        file,
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 256),
        ...(reason ? { status: 'failed', reason } : { status: 'queued' }),
      };
    });
    if (next.length === 0) return;
    const tooMany = next.filter((item) => item.status === 'queued').length > remaining;
    setError(tooMany ? tooManyFiles : '');
    setItems(tooMany ? [] : next);
  }

  async function send() {
    if (request.current || blocked || !queued) return;
    if (items.some((item) => item.status === 'queued' && !item.title.trim())) {
      setError('Vui lòng nhập tên cho tất cả tài liệu.');
      return;
    }
    if (queued > remaining) {
      setError(tooManyFiles);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const mark = (index: number, change: Partial<UploadItem>) =>
      setItems((old) => old.map((entry, at) => (at === index ? { ...entry, ...change } : entry)));
    let left = queued;
    let refused = failed;
    setBusy(true);
    setError('');
    for (const [index, item] of items.entries()) {
      if (item.status !== 'queued') continue;
      if (controller.signal.aborted) break;
      mark(index, { status: 'sending' });
      const body = new FormData();
      body.set('title', item.title.trim());
      body.set('file', item.file);
      try {
        await upload(body, controller.signal);
        if (!mounted.current) return;
        left -= 1;
        mark(index, { status: 'done' });
      } catch (caught) {
        if (!mounted.current) return;
        if (controller.signal.aborted) {
          mark(index, {
            status: 'failed',
            reason: 'Đã dừng khi đang tải. Hãy kiểm tra danh sách trước khi tải lại tệp này.',
          });
          break;
        }
        const failure = uploadFailure(caught, limits);
        if (failure.kind === 'retry') {
          mark(index, { status: 'queued' });
          setError(failure.message);
          break;
        }
        left -= 1;
        refused += 1;
        mark(index, { status: 'failed', reason: failure.message });
        if (failure.kind === 'stop') break;
      }
    }
    request.current = null;
    setBusy(false);
    refresh();
    if (!left && !refused && !controller.signal.aborted) finished(items.length);
  }

  return (
    <ConfirmDialog
      open
      title="Tải tài liệu lên"
      description={`Chọn một hoặc nhiều tệp. Còn chỗ cho ${remaining} tài liệu.`}
      confirmLabel="Tải lên"
      cancelLabel={done ? 'Đóng' : 'Hủy'}
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={blocked || !queued}
      onConfirm={() => void send()}
      onCancel={close}
    >
      {error ? <Alert tone="warning">{error}</Alert> : null}
      <label className="block">
        Tệp tài liệu
        <input
          ref={fileInputRef}
          type="file"
          aria-label="Tệp tài liệu"
          multiple
          accept={limits.allowedFileTypes.join(',')}
          disabled={busy}
          onChange={(event) => {
            select(event.target.files);
            // Lets the same file be chosen again after it was corrected.
            event.target.value = '';
          }}
          className="sr-only"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="outline" disabled={busy} onClick={() => fileInputRef.current?.click()}>
            {items.length ? 'Chọn tệp khác' : 'Chọn tệp'}
          </Button>
          <span className="text-sm text-fg-secondary">{limitsText(limits)}</span>
        </div>
      </label>
      {items.length ? (
        <p role="status" className="text-sm text-fg-secondary">
          Đã tải lên {done}/{items.length} tài liệu.
          {failed ? ` ${failed} tệp chưa tải được, xem lý do ở từng tệp.` : ''}
          {!busy && done + failed > 0 && queued
            ? ` Còn ${queued} tệp chưa gửi, chọn “Tải lên” để gửi tiếp.`
            : ''}
        </p>
      ) : null}
      <div className="max-h-80 space-y-3 overflow-y-auto">
        {items.map((item, index) => (
          <div key={index} className="rounded-lg border border-border p-3">
            <p className="break-words text-caption text-fg-muted">
              {item.file.name} · {STATUS_TEXT[item.status]}
            </p>
            {item.reason ? <p className="mt-1 text-sm text-danger">{item.reason}</p> : null}
            {item.status === 'queued' || item.status === 'sending' ? (
              <label className="mt-2 block text-sm">
                Tên tài liệu {index + 1}
                <input
                  maxLength={256}
                  value={item.title}
                  disabled={busy}
                  onChange={(event) =>
                    setItems((old) =>
                      old.map((entry, at) =>
                        at === index ? { ...entry, title: event.target.value } : entry,
                      ),
                    )
                  }
                  className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-fg"
                />
              </label>
            ) : null}
          </div>
        ))}
      </div>
      {busy ? (
        <Button variant="outline" onClick={() => request.current?.abort()}>
          Dừng tải
        </Button>
      ) : null}
    </ConfirmDialog>
  );
}
