import { useRef, useState } from 'react';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import {
  limitsText,
  type KnowledgeDocument,
  type KnowledgeLimits,
} from '../model/knowledgeContracts';
import { fileProblem } from '../model/knowledgeErrors';

/** New file for a stored document. A refused file leaves the current content untouched. */
export function KnowledgeReplaceDialog({
  item,
  limits,
  busy,
  blocked,
  upload,
  close,
}: {
  item: KnowledgeDocument;
  limits: KnowledgeLimits;
  busy: boolean;
  blocked: boolean;
  /** Resolves to the reason when the new file was not accepted. */
  upload: (body: FormData) => Promise<string | null>;
  close: () => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function submit() {
    if (busy || blocked) return;
    const problem = !title.trim()
      ? 'Vui lòng nhập tên tài liệu.'
      : !file
        ? 'Vui lòng chọn tệp mới.'
        : fileProblem(file, limits);
    setError(problem ?? '');
    if (problem || !file) return;
    const body = new FormData();
    body.set('title', title.trim());
    body.set('file', file);
    body.set('version', String(item.version));
    setError((await upload(body)) ?? '');
  }

  return (
    <ConfirmDialog
      open
      title="Thay thế tài liệu"
      description="Nội dung cũ được giữ nguyên nếu tệp mới không đọc được."
      confirmLabel="Thay thế"
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={blocked}
      onConfirm={() => void submit()}
      onCancel={close}
    >
      {error ? <Alert tone="warning">{error}</Alert> : null}
      <label className="block">
        Tên tài liệu
        <input
          className="min-h-10 w-full border border-border-strong bg-surface px-3 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          required
          maxLength={256}
          disabled={busy}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="block">
        Tệp tài liệu
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          aria-label="Tệp tài liệu"
          disabled={busy}
          required
          accept={limits.allowedFileTypes.join(',')}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? file);
            setError('');
            // Lets the same file be chosen again after it was corrected.
            event.target.value = '';
          }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="outline" disabled={busy} onClick={() => fileInputRef.current?.click()}>
            Chọn tệp
          </Button>
          <span className="min-w-0 break-words text-sm text-fg-secondary">
            {file?.name ?? limitsText(limits)}
          </span>
        </div>
      </label>
    </ConfirmDialog>
  );
}
