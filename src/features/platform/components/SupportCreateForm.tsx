import { useCallback, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ErrorBlock,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { platformApi } from '../api/platformApi';
import { SUPPORT_FILE_ACCEPT, supportFileError } from '../model/supportFiles';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';
import type { SupportOwner } from './SupportWorkspace';

export function SupportCreateForm({
  owner,
  requestPath,
  onCreated,
}: {
  owner: SupportOwner;
  requestPath: (id: string) => string;
  onCreated: () => void;
}) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const [destination, setDestination] = useState(
    query.get('associationId') ? 'association' : 'platform',
  );
  const [recipient, setRecipient] = useState(query.get('associationId') ?? '');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const company = owner.kind === 'company';
  const association = company && destination === 'association';
  const loadRecipients = useCallback(
    (signal: AbortSignal) =>
      company ? platformApi.companySupportRecipients(owner.id, signal) : Promise.resolve([]),
    [company, owner.id],
  );
  const recipients = useAsyncResource(loadRecipients);
  const action = useResourceAction(onCreated);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (association && !recipients.data?.some((item) => item.tenantId === recipient)) {
      setError('Vui lòng chọn hiệp hội liên quan.');
      return;
    }
    if (!subject.trim() || !description.trim()) {
      setError('Vui lòng nhập tiêu đề và mô tả.');
      return;
    }
    if (subject.trim().length > 200 || description.trim().length > 8000) {
      setError('Tiêu đề tối đa 200 ký tự, mô tả tối đa 8.000 ký tự.');
      return;
    }
    setError('');
    const invalidFiles = supportFileError(files);
    if (invalidFiles) {
      setError(invalidFiles);
      return;
    }
    const body = {
      subject: subject.trim(),
      description: description.trim(),
      recipientTenantId: association ? recipient : null,
    };
    const result = await action.execute(
      (signal) =>
        company
          ? platformApi.createCompanySupportRequest(owner.id, body, signal, files)
          : platformApi.createSupportRequest(owner.id, body, signal, files),
      { success: 'Đã gửi yêu cầu hỗ trợ.' },
    );
    if (result) void navigate(requestPath(result.supportRequestId));
  }

  return (
    <Panel title="Gửi yêu cầu mới">
      <ActionFeedbackAlert feedback={action.feedback} />
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {company ? (
          <SelectField
            label="Nơi nhận hỗ trợ"
            required
            value={destination}
            disabled={action.pending}
            options={[
              { value: 'platform', label: 'BizConnect' },
              { value: 'association', label: 'Hiệp hội' },
            ]}
            onChange={(event) => {
              setDestination(event.target.value);
              setRecipient('');
              setError('');
            }}
          />
        ) : (
          <Alert>
            Nơi nhận: <strong>BizConnect — Quản trị nền tảng</strong>.
          </Alert>
        )}
        <p className="text-caption text-fg-secondary">
          {association
            ? 'Hiệp hội hỗ trợ gia nhập, hội viên, hội phí, quyền lợi và sự kiện.'
            : 'BizConnect hỗ trợ tài khoản, hồ sơ và lỗi sử dụng hệ thống.'}
        </p>
        {association ? (
          <>
            <SelectField
              label="Hiệp hội liên quan"
              required
              value={recipient}
              disabled={action.pending}
              placeholder="Chọn hiệp hội"
              options={(recipients.data ?? []).map((item) => ({
                value: item.tenantId,
                label: item.displayName,
              }))}
              onChange={(event) => {
                setRecipient(event.target.value);
                setError('');
              }}
            />
            {recipients.status === 'loading' ? <p>Đang tải hiệp hội…</p> : null}
            {recipients.status === 'error' ? (
              <ErrorBlock error={recipients.error} onRetry={recipients.reload} />
            ) : null}
            {recipients.status === 'success' && recipients.data.length === 0 ? (
              <Alert>
                Doanh nghiệp chưa có hồ sơ gia nhập hoặc lịch sử hội viên với hiệp hội để gửi yêu
                cầu.
              </Alert>
            ) : null}
          </>
        ) : null}
        <TextField
          label="Tiêu đề"
          required
          maxLength={200}
          value={subject}
          disabled={action.pending}
          onChange={(event) => setSubject(event.target.value)}
        />
        <TextAreaField
          label="Mô tả"
          required
          rows={4}
          maxLength={8000}
          value={description}
          disabled={action.pending}
          onChange={(event) => setDescription(event.target.value)}
        />
        <div className="space-y-2">
          <label className="block text-body">
            Hình ảnh đính kèm (không bắt buộc)
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept={SUPPORT_FILE_ACCEPT}
              multiple
              disabled={action.pending}
              onChange={(event) => {
                const selected = [...files, ...Array.from(event.target.files ?? [])];
                const invalid = supportFileError(selected);
                setError(invalid ?? '');
                if (!invalid) setFiles(selected);
                event.target.value = '';
              }}
            />
            <span className="mt-2 flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                disabled={action.pending}
                onClick={() => fileInputRef.current?.click()}
              >
                Chọn ảnh
              </Button>
              <span className="text-caption text-fg-secondary">
                PNG, JPG/JPEG hoặc WebP
              </span>
            </span>
          </label>
          <p className="text-caption text-fg-secondary">
            Tối đa 3 ảnh PNG, JPG/JPEG hoặc WebP, mỗi ảnh không quá 2 MB.
          </p>
          {files.map((file, index) => (
            <div
              key={`${file.name}-${index}`}
              className="flex items-center justify-between gap-2 text-body"
            >
              <span className="min-w-0 break-all">{file.name}</span>
              <Button
                variant="ghost"
                disabled={action.pending}
                onClick={() => setFiles((current) => current.filter((_, item) => item !== index))}
              >
                Bỏ ảnh {file.name}
              </Button>
            </div>
          ))}
        </div>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div>
          <Button
            type="submit"
            loading={action.pending}
            disabled={association && !recipients.data?.some((item) => item.tenantId === recipient)}
          >
            Gửi yêu cầu
          </Button>
        </div>
      </form>
    </Panel>
  );
}
