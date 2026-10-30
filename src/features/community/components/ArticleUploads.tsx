import { useRef, useState } from 'react';
import { apiRequest } from '@/core/api';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { Alert, Button } from '@/shared/ui';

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
  disabled = false,
  label = 'Thêm ảnh hoặc tài liệu',
}: {
  tenantId: string;
  onUploaded: (file: UploadedArticleFile) => void;
  onBusy: (busy: boolean) => void;
  imagesOnly?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  async function upload(file: File) {
    if (inFlight.current || disabled) return;
    const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
    const allowed = imagesOnly
      ? ['png', 'jpg', 'jpeg', 'webp']
      : ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'docx', 'xlsx'];
    if (!allowed.includes(extension)) {
      setError(
        imagesOnly
          ? 'Chọn ảnh PNG, JPEG hoặc WebP.'
          : 'Chọn ảnh, PDF, Word (.docx) hoặc Excel (.xlsx).',
      );
      return;
    }
    if (file.size > 10485760) {
      setError('Mỗi tệp tối đa 10 MB.');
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
        await apiRequest<UploadedArticleFile>(
          `/community-event/api/tenants/${encodeURIComponent(tenantId)}/articles/uploads`,
          { method: 'POST', body: form, authenticated: true, replayOnUnauthorized: false },
        ),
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
    <div className="space-y-2">
      <label className="block text-body font-medium">
        {label}
        <input
          type="file"
          disabled={busy || disabled}
          accept={imagesOnly ? '.png,.jpg,.jpeg,.webp' : '.png,.jpg,.jpeg,.webp,.pdf,.docx,.xlsx'}
          className="mt-2 block"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = '';
          }}
        />
      </label>
      <p className="text-caption text-fg-secondary">
        {imagesOnly
          ? 'PNG, JPEG hoặc WebP; tối đa 10 MB/ảnh.'
          : 'PNG, JPEG, WebP, PDF, Word hoặc Excel; tối đa 10 MB/tệp.'}
      </p>
      {busy ? <Button loading>Đang tải tệp</Button> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}
