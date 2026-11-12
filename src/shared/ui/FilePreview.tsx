import { useCallback, useEffect, useRef, useState } from 'react';
import type { DownloadedFile } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert } from './Alert';
import { Button } from './Button';
import { FormDialog } from './FormDialog';

/** Loads one protected file; supplied by the feature API that owns the document. */
export type FileLoader = (signal: AbortSignal) => Promise<DownloadedFile>;

export function FilePreviewButton({
  load,
  name,
  compact = false,
}: {
  load: FileLoader;
  name: string;
  /** A short text action for dense lists. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact ? (
        <button
          type="button"
          aria-label={`Xem ${name}`}
          onClick={() => setOpen(true)}
          className="inline-flex min-h-8! shrink-0 items-center rounded-lg px-2.5 text-[13px] font-semibold whitespace-nowrap text-primary hover:bg-primary-subtle"
        >
          Xem
        </button>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)}>
          Xem hồ sơ
        </Button>
      )}
      {open ? <FilePreview load={load} name={name} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function FilePreview({
  load,
  name,
  onClose,
}: {
  load: FileLoader;
  name: string;
  onClose: () => void;
}) {
  // The dialog is mounted for one file: keep the loader stable so the file is fetched once.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);
  const stable = useCallback((signal: AbortSignal) => loadRef.current(signal), []);
  const resource = useAsyncResource(stable);
  return (
    <FormDialog open title={name} size="xl" onClose={onClose}>
      {resource.status === 'loading' ? <p role="status">Đang mở hồ sơ…</p> : null}
      {resource.status === 'error' ? (
        <Alert tone="danger">
          Không mở được hồ sơ. Kiểm tra quyền truy cập hoặc thử lại.
          <Button onClick={resource.reload}>Thử lại</Button>
        </Alert>
      ) : null}
      {resource.status === 'success' ? (
        <PreviewContent blob={resource.data.blob} name={name} />
      ) : null}
    </FormDialog>
  );
}

function PreviewContent({ blob, name }: { blob: Blob; name: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (frame.current) frame.current.src = `${url}#toolbar=0&navpanes=0`;
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  if (blob.type === 'application/pdf')
    return <iframe ref={frame} title={name} className="h-[70vh] w-full" />;
  if (['image/png', 'image/jpeg', 'image/webp'].includes(blob.type))
    return <img ref={image} alt={name} className="max-h-[70vh] w-full object-contain" />;
  return <Alert>Định dạng tài liệu chưa hỗ trợ xem trực tiếp.</Alert>;
}

export function FileDownloadButton({ load, fileName }: { load: FileLoader; fileName: string }) {
  const [error, setError] = useState('');
  const download = useSubmitAction((signal: AbortSignal) => load(signal));
  return (
    <div className="my-3">
      <Button
        variant="outline"
        loading={download.pending}
        onClick={() => {
          void download.run().then((result) => {
            if (result.status === 'success') {
              const url = URL.createObjectURL(result.value.blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = result.value.fileName ?? fileName;
              anchor.click();
              URL.revokeObjectURL(url);
              setError('');
            } else if (result.status === 'error')
              setError('Không tải được tài liệu. Kiểm tra quyền truy cập hoặc thử lại.');
          });
        }}
      >
        Tải xuống {fileName}
      </Button>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}
