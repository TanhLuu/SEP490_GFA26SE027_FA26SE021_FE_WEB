import { useState } from 'react';
import { apiDownload, apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, Icon } from '@/shared/ui';
import { rows, text, type Row } from '@/shared/types/records';

import { documentFileError } from './documentFileRules';

export function DocumentUpload({
  path,
  version,
  requirements = [],
  requiredLegal = false,
  documentId,
  initial,
  disabled,
  onUploaded,
  onBusyChange,
}: {
  path: string;
  version: number;
  requirements?: Row[];
  requiredLegal?: boolean;
  documentId?: string;
  initial?: Row;
  disabled?: boolean;
  onUploaded: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState(
    requiredLegal
      ? 'BUSINESS_REGISTRATION_CERTIFICATE'
      : text(initial ?? {}, 'documentType') || 'EVIDENCE',
  );
  const [requirement, setRequirement] = useState(text(initial ?? {}, 'applicationRequirementId'));
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  function chooseFile(candidate?: File) {
    if (disabled || upload.pending) return;
    const invalid = candidate ? documentFileError(candidate) : null;
    setFile(invalid ? null : (candidate ?? null));
    setError(invalid ?? '');
  }
  const upload = useSubmitAction((signal: AbortSignal, input: FormData) =>
    apiRequest<Row>(`${path}/documents${documentId ? `/${documentId}` : ''}/upload`, {
      method: documentId ? 'PUT' : 'POST',
      body: input,
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!file || disabled || upload.pending) return;
        const invalid = documentFileError(file);
        if (invalid) {
          setError(invalid);
          return;
        }
        const form = new FormData();
        form.set('version', String(version));
        form.set('documentType', type);
        form.set('file', file);
        if (requirement) form.set('applicationRequirementId', requirement);
        onBusyChange?.(true);
        void upload
          .run(form)
          .then((result) => {
            if (result.status === 'success') {
              setFile(null);
              setError('');
              onUploaded();
            } else if (result.status === 'error') {
              setError(
                normalizeError(result.error).status === 403
                  ? 'Không có quyền tải tài liệu này.'
                  : 'Chưa tải được tài liệu. Kiểm tra lại hồ sơ trước khi thử lại.',
              );
              onUploaded();
            }
          })
          .finally(() => onBusyChange?.(false));
      }}
    >
      {!requiredLegal ? (
        <label className="block">
          Loại tài liệu
          <input
            className="block min-h-11 rounded-sm border border-border bg-surface p-2"
            required
            maxLength={80}
            value={type}
            onChange={(e) => setType(e.target.value)}
            disabled={disabled || upload.pending}
          />
        </label>
      ) : null}
      {!requiredLegal &&
      rows(requirements).some((r) => r.requirementTypeSnapshot === 'DOCUMENT') ? (
        <label className="block">
          Yêu cầu tài liệu
          <select
            className="block min-h-11 border border-border bg-surface p-2"
            value={requirement}
            onChange={(e) => setRequirement(e.target.value)}
            disabled={disabled || upload.pending}
          >
            <option value="">Tài liệu bổ sung</option>
            {requirements
              .filter((r) => r.requirementTypeSnapshot === 'DOCUMENT')
              .map((r) => (
                <option
                  key={text(r, 'applicationRequirementId')}
                  value={text(r, 'applicationRequirementId')}
                >
                  {text(r, 'requirementNameSnapshot')}
                  {r.isRequiredSnapshot ? ' (bắt buộc)' : ''}
                </option>
              ))}
          </select>
        </label>
      ) : null}
      <label
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors focus-within:ring-2 focus-within:ring-focus ${dragging ? 'border-primary bg-primary-subtle' : 'border-border bg-page'} ${disabled || upload.pending ? 'pointer-events-none opacity-60' : 'hover:border-primary hover:bg-primary-subtle'}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !upload.pending) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          chooseFile(event.dataTransfer.files[0]);
        }}
      >
        <input
          className="sr-only"
          aria-label="Tệp tài liệu"
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          disabled={disabled || upload.pending}
          onChange={(event) => {
            chooseFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-subtle text-primary">
          <Icon name={file ? 'document' : 'upload'} className="h-6 w-6" />
        </span>
        <span className="max-w-full break-words text-body font-semibold text-fg">
          {file ? file.name : 'Chọn tệp hoặc kéo thả vào đây'}
        </span>
        <span className="text-caption text-fg-secondary">
          {file
            ? `${(file.size / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} KB · Chưa tải lên`
            : requiredLegal
              ? 'Giấy chứng nhận đăng ký doanh nghiệp · PDF, PNG, JPEG · Tối đa 10 MB'
              : 'PDF, PNG, JPEG · Tối đa 10 MB'}
        </span>
        <span className="rounded-lg border border-border bg-surface px-4 py-2 text-body font-semibold text-primary">
          {file ? 'Chọn tệp khác' : 'Chọn tệp'}
        </span>
      </label>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={upload.pending} disabled={disabled || !file}>
          {documentId ? 'Thay thế tệp' : 'Tải tài liệu lên'}
        </Button>
        {file && !upload.pending ? (
          <span className="text-caption text-fg-secondary">Bấm tải lên để lưu tệp vào hồ sơ.</span>
        ) : null}
      </div>
    </form>
  );
}
export function DocumentDownload({ path, fileName }: { path: string; fileName: string }) {
  const [error, setError] = useState('');
  const download = useSubmitAction((signal: AbortSignal) =>
    apiDownload(path, { authenticated: true, signal }),
  );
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
