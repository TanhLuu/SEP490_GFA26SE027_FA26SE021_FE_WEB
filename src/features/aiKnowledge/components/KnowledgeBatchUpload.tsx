import { useEffect, useRef, useState } from 'react';
import { normalizeError } from '@/core/errors';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import type { KnowledgeLimits } from '../model/knowledgeContracts';

interface UploadItem {
  file: File;
  title: string;
  status: 'queued' | 'sending' | 'done' | 'failed';
}
export function KnowledgeBatchUpload({
  limits,
  remaining,
  blocked,
  upload,
  refresh,
  close,
}: {
  limits: KnowledgeLimits;
  remaining: number;
  blocked: boolean;
  upload: (body: FormData, signal: AbortSignal) => Promise<unknown>;
  refresh: () => void;
  close: () => void;
}) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stopped, setStopped] = useState(false);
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
  const queued = items.filter((item) => item.status === 'queued').length;
  const complete = items.filter((item) => item.status === 'done').length;
  function select(files: FileList | null) {
    setError('');
    setItems([]);
    const next = Array.from(files ?? []);
    if (next.length > remaining) {
      setError(`Chỉ còn chỗ cho ${remaining} tài liệu. Hãy chọn ít tệp hơn.`);
      return;
    }
    if (
      next.some(
        (file) =>
          !file.size ||
          file.size > limits.maxFileBytes ||
          !limits.allowedFileTypes.includes('.' + (file.name.split('.').pop() ?? '').toLowerCase()),
      )
    ) {
      setError('Có tệp không đúng định dạng hoặc vượt dung lượng cho phép. Chưa tải tệp nào lên.');
      return;
    }
    setItems(
      next.map((file) => ({
        file,
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 256),
        status: 'queued',
      })),
    );
    setStopped(false);
  }
  async function send() {
    if (busy || request.current || blocked || stopped || !queued) return;
    if (items.some((item) => !item.title.trim())) {
      setError('Nhập tên cho tất cả tài liệu.');
      return;
    }
    if (items.length > remaining) {
      setError('Số chỗ trống đã thay đổi. Hãy tải lại danh sách tài liệu.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    let allSucceeded = true;
    try {
      for (let index = 0; index < items.length; index++) {
        const item = items[index];
        if (!item || item.status !== 'queued' || controller.signal.aborted) {
          allSucceeded = false;
          break;
        }
        setItems((old) =>
          old.map((entry, at) => (at === index ? { ...entry, status: 'sending' } : entry)),
        );
        const body = new FormData();
        body.set('title', item.title.trim());
        body.set('file', item.file);
        try {
          await upload(body, controller.signal);
          if (!mounted.current) return;
          setItems((old) =>
            old.map((entry, at) => (at === index ? { ...entry, status: 'done' } : entry)),
          );
        } catch (failure) {
          if (!mounted.current) return;
          allSucceeded = false;
          const code = normalizeError(failure).code;
          setItems((old) =>
            old.map((entry, at) => (at === index ? { ...entry, status: 'failed' } : entry)),
          );
          setStopped(true);
          setError(
            controller.signal.aborted
              ? 'Đã dừng tải. Kiểm tra danh sách để biết tệp đang xử lý đã được lưu hay chưa.'
              : code === 'AI_DOCUMENT_TOO_MANY_PAGES'
                ? 'Tệp vượt số trang cho phép. Những tệp trước đã được giữ lại; dùng Thay thế để sửa tài liệu lỗi.'
                : code === 'AI_DOCUMENT_INVALID_ENCODING'
                  ? 'File TXT phải dùng mã hóa UTF-8. Những tệp trước đã được giữ lại; lưu lại file lỗi bằng UTF-8 rồi chọn Thay thế.'
                  : code === 'AI_DOCUMENT_UNSUPPORTED_STRUCTURE'
                    ? 'Chưa đọc được cấu trúc Word này. Những tệp trước đã được giữ lại; chuyển số thứ tự và chú thích thành văn bản thường, chấp nhận các thay đổi được theo dõi rồi chọn Thay thế.'
                    : 'Đã dừng ở tệp gặp lỗi. Những tệp trước đã được giữ lại. Kiểm tra danh sách trước khi tải lại để tránh tạo tài liệu trùng.',
          );
          break;
        }
      }
    } finally {
      request.current = null;
      if (mounted.current) {
        setBusy(false);
        refresh();
      }
    }
    if (allSucceeded && !controller.signal.aborted && mounted.current) close();
  }
  return (
    <ConfirmDialog
      open
      title="Tải tài liệu lên"
      description="Chọn một hoặc nhiều tệp. Từng tệp được xử lý lần lượt; tệp đã thành công được giữ lại nếu một tệp sau gặp lỗi."
      confirmLabel="Tải lên"
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={blocked || !queued || stopped}
      onConfirm={() => void send()}
      onCancel={close}
    >
      <p className="text-sm text-fg-secondary">
        Còn chỗ cho {remaining} tài liệu. Thay thế tài liệu cũ không chiếm thêm chỗ.
      </p>
      {error ? <Alert tone="warning">{error}</Alert> : null}
      <label className="block">
        File tài liệu
        <input
          ref={fileInputRef}
          type="file"
          aria-label="File tài liệu"
          multiple
          accept={limits.allowedFileTypes.join(',')}
          disabled={busy || stopped}
          onChange={(event) => select(event.target.files)}
          className="sr-only"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            disabled={busy || stopped}
            onClick={() => fileInputRef.current?.click()}
          >
            Chọn tệp
          </Button>
          <span className="text-sm text-fg-secondary">
            Định dạng cho phép: {limits.allowedFileTypes.join(', ')}
          </span>
        </div>
      </label>
      {items.length ? (
        <p role="status" className="text-sm text-fg-secondary">
          Đã xử lý {complete}/{items.length} tài liệu.
        </p>
      ) : null}
      <div className="max-h-80 space-y-3 overflow-y-auto">
        {items.map((item, index) => (
          <div key={index} className="rounded-lg border border-border p-3">
            <p className="break-words text-caption text-fg-muted">
              {item.file.name} ·{' '}
              {
                {
                  queued: 'Chờ tải',
                  sending: 'Đang xử lý',
                  done: 'Đã tải thành công',
                  failed: 'Chưa hoàn tất',
                }[item.status]
              }
            </p>
            <label className="mt-2 block text-sm">
              Tên tài liệu {index + 1}
              <input
                maxLength={256}
                value={item.title}
                disabled={busy || item.status !== 'queued' || stopped}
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
