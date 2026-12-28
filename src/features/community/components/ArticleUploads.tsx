import { useRef, useState } from 'react';
import { articleFileApi } from '../api/articleFileApi';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { Alert, Button, Icon } from '@/shared/ui';
import { fileSizeMessage, fileTypeMessage } from '@/shared/utils/fileMessages';

export interface UploadedArticleFile {
  fileId: string;
  fileName: string;
  contentType: string;
  mediaType: 'IMAGE' | 'FILE';
}
export function ArticleUploads({
  tenantId,
  onUploaded,
  onBusy,
  imagesOnly = false,
  documentsOnly = false,
  variant = 'input',
  disabled = false,
  label = 'Thêm ảnh hoặc tài liệu',
}: {
  tenantId: string;
  onUploaded: (file: UploadedArticleFile) => void;
  onBusy: (busy: boolean) => void;
  imagesOnly?: boolean;
  documentsOnly?: boolean;
  variant?: 'input' | 'dropzone' | 'button';
  disabled?: boolean;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const blocked = busy || disabled;
  const extensions = imagesOnly
    ? ['png', 'jpg', 'jpeg', 'webp']
    : documentsOnly
      ? ['pdf', 'docx', 'xlsx']
      : ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'docx', 'xlsx'];
  async function upload(file: File) {
    if (inFlight.current || disabled) return;
    const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
    if (!extensions.includes(extension)) {
      setError(
        fileTypeMessage(
          imagesOnly
            ? 'PNG, JPEG hoặc WebP'
            : documentsOnly
              ? 'PDF, Word (.docx) hoặc Excel (.xlsx)'
              : 'ảnh, PDF, Word (.docx) hoặc Excel (.xlsx)',
        ),
      );
      return;
    }
    if (file.size > 10485760) {
      setError(fileSizeMessage('10 MB'));
      return;
    }
    inFlight.current = true;
    setBusy(true);
    onBusy(true);
    setError(null);
    try {
      const form = new FormData();
      const types: Record<string, string> = {
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        webp: 'image/webp',
        pdf: 'application/pdf',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      };
      const type = types[file.name.split('.').at(-1)?.toLowerCase() ?? ''] ?? file.type;
      form.append('file', new File([file], file.name, { type }));
      onUploaded(
        await articleFileApi.upload<UploadedArticleFile>(tenantId, form, {
          replayOnUnauthorized: false,
        }),
      );
    } catch (cause) {
      setError(getErrorMessage(normalizeError(cause)));
    } finally {
      inFlight.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <div className="min-w-0 space-y-2" aria-busy={busy || undefined}>
      <label className={variant === 'input' ? 'block text-body font-medium' : 'sr-only'}>
        {label}
        <input
          ref={input}
          type="file"
          disabled={blocked}
          accept={extensions.map((extension) => `.${extension}`).join(',')}
          className="mt-2 block w-full min-w-0 max-w-full text-caption"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = '';
          }}
        />
      </label>
      {variant === 'dropzone' ? (
        <button
          type="button"
          disabled={blocked}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            if (!blocked) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file && !blocked) void upload(file);
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${dragging ? 'border-primary bg-primary-subtle' : 'border-border bg-subtle hover:border-primary hover:bg-primary-subtle'}`}
        >
          <Icon name="upload" className="h-6 w-6 text-primary" />
          <span className="font-medium text-fg">{busy ? 'Đang tải ảnh bìa…' : label}</span>
          <span className="text-caption text-fg-secondary">Chọn hoặc kéo thả ảnh vào đây</span>
        </button>
      ) : variant === 'button' ? (
        <Button
          variant="outline"
          disabled={blocked}
          className="w-full"
          loading={busy}
          onClick={() => input.current?.click()}
        >
          {label}
        </Button>
      ) : null}
      {!documentsOnly && (
        <p className="text-caption text-fg-secondary">
          {imagesOnly
            ? 'PNG, JPEG hoặc WebP; tối đa 10 MB/ảnh.'
            : 'PNG, JPEG, WebP, PDF, Word hoặc Excel; tối đa 10 MB/tệp.'}
        </p>
      )}
      {busy ? (
        <p role="status" className="text-caption text-fg-secondary">
          Đang tải tệp, vui lòng chờ…
        </p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}
