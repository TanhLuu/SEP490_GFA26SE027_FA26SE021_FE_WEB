import { useCallback, useState } from 'react';
import type { DocumentPage, DownloadedFile } from '@/core/api';
import { Button } from './Button';
import { ProtectedDocumentViewer } from './ProtectedDocumentViewer';

/**
 * Loads one page of a protected document as a stamped image (see DocumentPage); supplied by the feature
 * API that owns the document. The original file is never requested.
 */
export type FileLoader = (signal: AbortSignal, page: DocumentPage) => Promise<DownloadedFile>;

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

/** View-only: documents are never offered for download, print or copy (see ProtectedDocumentViewer). */
export function FilePreview({
  load,
  name,
  onClose,
}: {
  load: FileLoader;
  name: string;
  onClose: () => void;
}) {
  const loadPage = useCallback(
    (page: number, width: number, label: string, signal: AbortSignal) =>
      load(signal, { page, width, label }),
    [load],
  );
  return <ProtectedDocumentViewer name={name} loadPage={loadPage} onClose={onClose} />;
}
