import { useState } from 'react';
import { apiDownload, apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button } from '@/shared/ui';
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
}: {
  path: string;
  version: number;
  requirements?: Row[];
  requiredLegal?: boolean;
  documentId?: string;
  initial?: Row;
  disabled?: boolean;
  onUploaded: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState(
    requiredLegal
      ? 'BUSINESS_REGISTRATION_CERTIFICATE'
      : text(initial ?? {}, 'documentType') || 'EVIDENCE',
  );
  const [requirement, setRequirement] = useState(text(initial ?? {}, 'applicationRequirementId'));
  const [error, setError] = useState('');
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
        void upload.run(form).then((result) => {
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
        });
      }}
    >
      <p className="text-body text-fg-secondary">PDF, PNG hoặc JPEG; tối đa 10 MB.</p>
      {requiredLegal ? (
        <p>Giấy chứng nhận đăng ký doanh nghiệp (bắt buộc).</p>
      ) : (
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
      )}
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
      <label className="block">
        Tệp tài liệu
        <input
          className="block min-h-11 w-full"
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          required
          disabled={disabled || upload.pending}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setError('');
          }}
        />
      </label>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button type="submit" loading={upload.pending} disabled={disabled || !file}>
        {documentId ? 'Thay thế tệp' : 'Tải tài liệu lên'}
      </Button>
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
