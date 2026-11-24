import { supportApi } from '../api/supportApi';
import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Button, Panel, TextAreaField, TextField } from '@/shared/ui';
import { SUPPORT_FILE_ACCEPT, supportFileError } from '../model/supportFiles';
import { useResourceAction, ActionFeedbackAlert } from '@/features/platform';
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
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const action = useResourceAction(onCreated);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      recipientTenantId: null,
    };
    const result = await action.execute(
      (signal) => supportApi.createSupportRequest(owner.id, body, signal, files),
      { success: 'Đã gửi yêu cầu hỗ trợ.' },
    );
    if (result) void navigate(requestPath(result.supportRequestId));
  }

  return (
    <Panel title="Gửi yêu cầu mới">
      <ActionFeedbackAlert feedback={action.feedback} />
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <Alert>
          Nơi nhận: <strong>BizConnect — Quản trị nền tảng</strong>.
        </Alert>
        <p className="text-caption text-fg-secondary">
          BizConnect hỗ trợ tài khoản, hồ sơ và lỗi sử dụng hệ thống.
        </p>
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
              <span className="text-caption text-fg-secondary">PNG, JPG/JPEG hoặc WebP</span>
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
          <Button type="submit" loading={action.pending}>
            Gửi yêu cầu
          </Button>
        </div>
      </form>
    </Panel>
  );
}
