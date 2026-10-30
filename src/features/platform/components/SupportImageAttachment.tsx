import { useEffect, useState } from 'react';
import { apiDownload } from '@/core/api';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { SUPPORT_FILE_TYPES } from '../model/supportFiles';

export function SupportImageAttachment({ source, fileName }: { source: string; fileName: string }) {
  const [image, setImage] = useState<{ url: string | null; error: string | null }>({
    url: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    void apiDownload(source, { authenticated: true, signal: controller.signal })
      .then(({ blob }) => {
        if (controller.signal.aborted) return;
        if (!SUPPORT_FILE_TYPES.includes(blob.type))
          throw new Error('Không hiển thị được ảnh này.');
        url = URL.createObjectURL(blob);
        setImage({ url, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setImage({ url: null, error: getErrorMessage(normalizeError(error)) });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [source, attempt]);

  return (
    <div className="mt-3 max-w-full">
      {image.error ? (
        <div className="space-y-2">
          <Alert tone="danger">{image.error}</Alert>
          <Button
            variant="outline"
            onClick={() => {
              setImage({ url: null, error: null });
              setAttempt((value) => value + 1);
            }}
          >
            Thử tải lại ảnh {fileName}
          </Button>
        </div>
      ) : image.url ? (
        <button
          type="button"
          aria-label={`Xem ảnh ${fileName}`}
          className="block max-w-full rounded-xl border border-border bg-surface p-2 text-left focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() => setOpen(true)}
        >
          <img
            src={image.url}
            alt={fileName}
            className="h-40 w-56 max-w-full rounded-lg object-contain"
            onError={() =>
              setImage({ url: null, error: 'Không hiển thị được ảnh. Vui lòng thử lại.' })
            }
          />
          <span className="mt-2 block break-all text-caption text-primary">
            Xem ảnh: {fileName}
          </span>
        </button>
      ) : (
        <p role="status" className="text-caption text-fg-secondary">
          Đang tải ảnh {fileName}…
        </p>
      )}
      <FormDialog
        open={open && Boolean(image.url)}
        title={`Ảnh: ${fileName}`}
        size="xl"
        onClose={() => {
          setOpen(false);
          setZoom(1);
        }}
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={zoom <= 0.5}
            onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}
          >
            Thu nhỏ ảnh
          </Button>
          <Button
            variant="outline"
            disabled={zoom >= 3}
            onClick={() => setZoom((value) => Math.min(3, value + 0.25))}
          >
            Phóng to ảnh
          </Button>
          <Button variant="ghost" onClick={() => setZoom(1)}>
            Kích thước ban đầu
          </Button>
        </div>
        <div className="max-h-[65dvh] overflow-auto">
          {image.url ? (
            <img
              src={image.url}
              alt={`Ảnh phóng to: ${fileName}`}
              className="mx-auto block h-auto"
              style={{ width: `${zoom * 100}%`, maxWidth: 'none' }}
            />
          ) : null}
        </div>
      </FormDialog>
    </div>
  );
}
