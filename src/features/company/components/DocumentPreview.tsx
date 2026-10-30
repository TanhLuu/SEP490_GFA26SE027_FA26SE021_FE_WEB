import { useCallback, useEffect, useRef, useState } from 'react';
import { apiDownload } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, FormDialog } from '@/shared/ui';

export function DocumentViewButton({ path, name }: { path: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Xem hồ sơ
      </Button>
      {open ? <DocumentPreview path={path} name={name} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function DocumentPreview({
  path,
  name,
  onClose,
}: {
  path: string;
  name: string;
  onClose: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) => apiDownload(path, { authenticated: true, signal }),
    [path],
  );
  const resource = useAsyncResource(load);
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
