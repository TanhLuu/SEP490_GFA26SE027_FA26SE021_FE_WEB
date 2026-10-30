import { useState } from 'react';
import { apiDownload, apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, Icon, SelectField } from '@/shared/ui';
import type { Row } from '@/shared/types/records';
import { documentTypeErrors, type RegistrationDocumentType } from '../model/documentTypes';
import { companyFailureMessage } from '../model/companyProfileValidation';
import { documentFileError } from './documentFileRules';
export function DocumentUpload({
  path,
  version,
  disabled,
  onUploaded,
  onBusyChange,
  catalogTypes,
  documentCount = 0,
  uploadedTypes = [],
}: {
  catalogTypes: RegistrationDocumentType[];
  documentCount?: number;
  uploadedTypes?: string[];
  path: string;
  version: number;
  disabled?: boolean;
  onUploaded: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [selected, setSelected] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const options = catalogTypes.filter((type) => !uploadedTypes.includes(type.code));
  const code = options.some((x) => x.code === selected) ? selected : (options[0]?.code ?? '');
  const upload = useSubmitAction((signal: AbortSignal, input: FormData) =>
    apiRequest<Row>(`${path}/documents/upload`, {
      method: 'POST',
      body: input,
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
  const blocked = !!disabled || upload.pending || !code || documentCount >= 20;
  function chooseFile(candidate?: File) {
    if (blocked) return;
    const invalid = candidate ? documentFileError(candidate) : null;
    setFile(invalid ? null : (candidate ?? null));
    setError(invalid ?? '');
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (blocked || !file) return;
        const invalid = documentFileError(file);
        if (invalid) {
          setError(invalid);
          return;
        }
        const form = new FormData();
        form.set('version', String(version));
        form.set('documentType', code);
        form.set('file', file);
        onBusyChange?.(true);
        void upload
          .run(form)
          .then((result) => {
            if (result.status === 'success') {
              setFile(null);
              setError('');
              onUploaded();
            } else if (result.status === 'error') {
              const failure = normalizeError(result.error);
              setError(
                documentTypeErrors[failure.code ?? ''] ??
                  companyFailureMessage(failure.code) ??
                  'Chưa tải được giấy tờ. Kiểm tra hồ sơ rồi thử lại.',
              );
              onUploaded();
            }
          })
          .finally(() => onBusyChange?.(false));
      }}
    >
      <p className="text-caption text-fg-secondary">
        Mỗi loại giấy tờ chỉ được tải 1 file. Muốn thay file, hãy xóa file cũ rồi tải lại. Tối đa 20
        tệp, tổng 50 MB; mỗi tệp tối đa 10 MB. PDF tối đa 200 trang, ảnh tối đa 20 triệu điểm ảnh.
      </p>
      {documentCount >= 20 ? (
        <Alert>Đã đủ 20 tệp. Xóa tệp không còn sử dụng trước khi tải thêm.</Alert>
      ) : null}
      {options.length === 0 ? (
        <Alert>
          {catalogTypes.length > 0 || uploadedTypes.length > 0
            ? 'Các loại giấy tờ hiện có đã được tải đủ. Xóa file cũ nếu muốn thay file.'
            : 'Hiện không có loại giấy tờ đang sử dụng để tải tệp.'}
        </Alert>
      ) : null}
      {options.length > 0 ? (
        <SelectField
          label="Loại giấy tờ"
          value={code}
          disabled={blocked}
          options={options.map((x) => ({
            value: x.code,
            label: x.name + (x.isRequired ? ' (bắt buộc)' : ''),
          }))}
          onChange={(e) => setSelected(e.target.value)}
        />
      ) : null}
      {options.find((x) => x.code === code)?.description ? (
        <p className="text-caption text-fg-secondary">
          {options.find((x) => x.code === code)?.description}
        </p>
      ) : null}
      <label
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors focus-within:ring-2 focus-within:ring-focus ${dragging ? 'border-primary bg-primary-subtle' : 'border-border bg-page'} ${blocked ? 'pointer-events-none opacity-60' : 'hover:border-primary hover:bg-primary-subtle'}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!blocked) setDragging(true);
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
          disabled={blocked}
          onChange={(event) => {
            chooseFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-subtle text-primary">
          <Icon name={file ? 'document' : 'upload'} className="h-6 w-6" />
        </span>
        <span className="max-w-full break-words font-semibold">
          {file ? file.name : 'Chọn tệp hoặc kéo thả vào đây'}
        </span>
        <span className="text-caption text-fg-secondary">
          {file
            ? `${(file.size / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} KB · Chưa tải lên`
            : 'PDF, PNG, JPEG · Tối đa 10 MB'}
        </span>
        <span className="rounded-lg border border-border bg-surface px-4 py-2 font-semibold text-primary">
          {file ? 'Chọn tệp khác' : 'Chọn tệp'}
        </span>
      </label>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button type="submit" loading={upload.pending} disabled={blocked || !file}>
        Tải tài liệu lên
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
