import { useCallback, useEffect, useRef, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog, Icon } from '@/shared/ui';
import { b2bOwnerApi } from '../api/b2bApi';
import { b2bErrorMessage } from '../model/b2bModel';
import type { AttachmentView } from '../model/contracts';

function chatFileError(files: readonly File[]): string | null {
  if (files.length > 5) return 'Mỗi tin nhắn tối đa 5 tệp.';
  for (const file of files) {
    if (!/\.(png|jpe?g|webp|pdf|docx?)$/i.test(file.name))
      return 'Chỉ gửi ảnh PNG/JPEG/WebP, Word (.doc/.docx) hoặc PDF.';
    if (!file.size) return 'Không thể gửi tệp rỗng.';
    if (file.size > 10 * 1024 * 1024) return 'Mỗi tệp tối đa 10 MB.';
  }
  return null;
}
function size(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.ceil(bytes / 1024)} KB`;
}
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ChatFilePicker({
  files,
  onChange,
  onError,
  disabled,
}: {
  files: readonly File[];
  onChange: (files: File[]) => void;
  onError: (error: string | null) => void;
  disabled: boolean;
}) {
  const image = useRef<HTMLInputElement>(null);
  const document = useRef<HTMLInputElement>(null);
  function select(input: HTMLInputElement) {
    const next = [...files, ...Array.from(input.files ?? [])];
    input.value = '';
    const error = chatFileError(next);
    onError(error);
    if (!error) onChange(next);
  }
  return (
    <div>
      {files.length ? (
        <ul aria-label="Tệp chờ gửi" className="mb-2 flex gap-2 overflow-x-auto py-1">
          {files.map((file, index) => (
            <li
              key={`${file.name}:${index}`}
              className="relative flex w-40 shrink-0 items-center gap-2 rounded-lg border border-border bg-surface-muted p-2 pr-7"
            >
              <DraftThumbnail file={file} />
              <div className="min-w-0">
                <p className="truncate text-caption" title={file.name}>
                  {file.name}
                </p>
                <p className="text-[10px] text-fg-muted">{size(file.size)}</p>
              </div>
              <button
                type="button"
                aria-label={`Bỏ tệp ${file.name}`}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                className="absolute right-1 top-1 rounded-full p-1 hover:bg-surface disabled:opacity-50"
              >
                <Icon name="close" className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-center gap-3 text-caption text-fg-secondary">
        <button
          type="button"
          disabled={disabled}
          onClick={() => image.current?.click()}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 hover:bg-surface-muted disabled:opacity-50"
        >
          <Icon name="upload" className="size-4" />
          Ảnh
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => document.current?.click()}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 hover:bg-surface-muted disabled:opacity-50"
        >
          <Icon name="document" className="size-4" />
          Word/PDF
        </button>
        <span className="ml-auto hidden text-[11px] text-fg-muted sm:inline">
          Tối đa 5 tệp · 10 MB/tệp
        </span>
      </div>
      <input
        ref={image}
        aria-label="Chọn ảnh gửi"
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => select(event.currentTarget)}
      />
      <input
        ref={document}
        aria-label="Chọn Word hoặc PDF gửi"
        type="file"
        multiple
        accept=".doc,.docx,.pdf"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => select(event.currentTarget)}
      />
    </div>
  );
}

function BlobContent({
  blob,
  name,
  image,
  className,
  onLoad,
}: {
  blob: Blob;
  name: string;
  image: boolean;
  className: string;
  onLoad?: () => void;
}) {
  const picture = useRef<HTMLImageElement>(null);
  const document = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (picture.current) picture.current.src = url;
    if (document.current) document.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return image ? (
    <img ref={picture} alt={name} className={className} onLoad={onLoad} />
  ) : (
    <iframe ref={document} title={name} className={className} />
  );
}
function DraftThumbnail({ file }: { file: File }) {
  return /\.(png|jpe?g|webp)$/i.test(file.name) ? (
    <BlobContent blob={file} name="" image className="size-9 shrink-0 rounded object-cover" />
  ) : (
    <Icon name="document" className="size-6 shrink-0" />
  );
}

export function ChatMessageAttachments({
  companyId,
  files,
}: {
  companyId: string;
  files: readonly AttachmentView[];
}) {
  return (
    <ul aria-label="Tệp đính kèm" className="my-1 space-y-2">
      {files.map((file) => (
        <li key={file.messageAttachmentId}>
          <ReceivedFile companyId={companyId} file={file} />
        </li>
      ))}
    </ul>
  );
}

function ReceivedFile({ companyId, file }: { companyId: string; file: AttachmentView }) {
  const image = file.contentType.startsWith('image/');
  const [preview, setPreview] = useState(false);
  const [visible, setVisible] = useState(() => !('IntersectionObserver' in window));
  const holder = useRef<HTMLDivElement>(null);
  // Download photos only when they approach the message viewport, always through authenticated HTTP.
  useEffect(() => {
    if (!image || !holder.current) return;
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [image]);
  const shouldLoad = (image && visible) || preview;
  const load = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        shouldLoad
          ? b2bOwnerApi.attachment(companyId, file.messageAttachmentId, signal)
          : Promise.resolve(null),
      [companyId, file.messageAttachmentId, shouldLoad],
    ),
  );
  const download = useSubmitAction((signal) =>
    b2bOwnerApi.attachment(companyId, file.messageAttachmentId, signal),
  );
  const [error, setError] = useState<string>();
  async function downloadFile() {
    const result = await download.run();
    if (result.status === 'success') {
      save(result.value.blob, file.fileName);
      setError(undefined);
    } else if (result.status === 'error') setError(b2bErrorMessage(result.error));
  }
  return (
    <div ref={holder} className="min-w-0 rounded-lg bg-black/5 p-2">
      {image ? (
        <button
          type="button"
          aria-label={`Xem ảnh ${file.fileName}`}
          onClick={() => {
            setPreview(true);
            if (load.status === 'error') load.reload();
          }}
          className="block min-h-16 w-full text-left"
        >
          {load.data ? (
            <BlobContent
              blob={load.data.blob}
              name={file.fileName}
              image
              onLoad={() =>
                holder.current?.dispatchEvent(new Event('chat-image-loaded', { bubbles: true }))
              }
              className="max-h-56 max-w-full rounded-lg object-contain"
            />
          ) : (
            <span className="text-caption">
              {load.status === 'error' ? 'Không mở được ảnh. Bấm để thử lại.' : 'Đang mở ảnh…'}
            </span>
          )}
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <Icon name="document" className="size-5 shrink-0" />
          <span className="break-all text-body">{file.fileName}</span>
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]">
        <span>{size(file.fileSizeBytes)}</span>
        {file.contentType === 'application/pdf' ? (
          <button
            type="button"
            onClick={() => {
              setPreview(true);
              if (load.status === 'error') load.reload();
            }}
            className="underline"
          >
            Xem PDF
          </button>
        ) : null}
        <button
          type="button"
          disabled={download.pending}
          onClick={() => void downloadFile()}
          className="underline disabled:opacity-50"
        >
          {download.pending ? 'Đang tải…' : 'Tải xuống'}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-caption">
          {error}
        </p>
      ) : null}
      <FormDialog open={preview} title={file.fileName} size="xl" onClose={() => setPreview(false)}>
        {load.status === 'error' ? (
          <Alert tone="danger">
            {b2bErrorMessage(load.error)}
            <Button onClick={load.reload}>Thử lại</Button>
          </Alert>
        ) : !load.data ? (
          <p role="status">Đang mở tệp…</p>
        ) : (
          <BlobContent
            blob={load.data.blob}
            name={file.fileName}
            image={image}
            className={image ? 'max-h-[70vh] w-full object-contain' : 'h-[70vh] w-full'}
          />
        )}
      </FormDialog>
    </div>
  );
}
