import { useState } from 'react';

import { text, type Row } from '@/shared/types/records';
import { Alert, Button, Icon, SelectField, TextAreaField, TextField } from '@/shared/ui';

import { registrationFields } from '../model/companyContracts';
import { companyFieldError } from '../model/companyProfileValidation';
import { verifiedFields } from '../model/verification';

import { documentFileError } from '../model/documentFileRules';

export interface PendingFile {
  id: string;
  file: File;
  type: string;
}

/** Files chosen in the request form; they are uploaded right after the request is created. */
export function AttachmentPicker({
  files,
  types,
  disabled,
  onChange,
}: {
  files: PendingFile[];
  types: DocumentTypeOption[];
  disabled: boolean;
  onChange: (files: PendingFile[]) => void;
}) {
  const [error, setError] = useState('');
  return (
    <fieldset className="space-y-3 rounded-lg border border-border p-4">
      <legend className="px-1 font-semibold">Giấy tờ chứng minh</legend>
      <p className="text-caption text-fg-secondary">
        PDF, PNG hoặc JPEG, mỗi tệp tối đa 10 MB. Bắt buộc khi đổi tên pháp lý, mã số thuế hoặc ngày
        thành lập.
      </p>
      {files.length > 0 ? (
        <ul className="divide-y divide-border rounded-md border border-border">
          {files.map((item) => (
            <li key={item.id} className="flex flex-wrap items-end gap-3 p-3">
              <span className="min-w-0 flex-1 truncate font-medium">{item.file.name}</span>
              <SelectField
                label="Loại giấy tờ"
                value={item.type}
                disabled={disabled}
                options={types
                  .filter(
                    (type) =>
                      type.code === item.type || !files.some((other) => other.type === type.code),
                  )
                  .map((type) => ({ value: type.code, label: type.name }))}
                onChange={(event) =>
                  onChange(
                    files.map((x) => (x.id === item.id ? { ...x, type: event.target.value } : x)),
                  )
                }
              />
              <Button
                variant="ghost"
                disabled={disabled}
                onClick={() => onChange(files.filter((x) => x.id !== item.id))}
              >
                Bỏ tệp
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <label
        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-strong px-4 py-2 text-sm font-semibold ${
          disabled || types.length === 0 || files.length >= Math.min(20, types.length)
            ? 'pointer-events-none opacity-50'
            : 'hover:bg-subtle'
        }`}
      >
        <Icon name="upload" className="h-4 w-4" />
        Chọn tệp đính kèm
        <input
          type="file"
          multiple
          className="sr-only"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          disabled={disabled || types.length === 0 || files.length >= Math.min(20, types.length)}
          onChange={(event) => {
            const chosen = Array.from(event.target.files ?? []);
            event.target.value = '';
            const invalid = chosen.map(documentFileError).find(Boolean);
            setError(invalid ?? '');
            const valid = chosen.filter((file) => !documentFileError(file));
            const available = types.filter(
              (type) => !files.some((item) => item.type === type.code),
            );
            if (valid.length > available.length) {
              setError('Mỗi loại giấy tờ chỉ được chọn 1 file. Bỏ file cũ nếu muốn thay file.');
              return;
            }
            onChange(
              [
                ...files,
                ...valid.map((file, index) => ({
                  id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
                  file,
                  type: available[index]?.code ?? '',
                })),
              ].slice(0, 20),
            );
          }}
        />
      </label>
      {types.length === 0 ? (
        <p className="text-caption text-fg-secondary">Đang tải danh sách loại giấy tờ…</p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </fieldset>
  );
}

export function ChangeRequestForm({
  company,
  initial,
  busy,
  documentTypes,
  onSave,
}: {
  company: Row;
  initial?: Row;
  busy: boolean;
  /** Given when creating: the form then takes files and can send the request right away. */
  documentTypes?: DocumentTypeOption[];
  onSave: (values: Row, files: PendingFile[], send: boolean) => Promise<void> | void;
}) {
  const [values, setValues] = useState<Row>(() =>
    Object.fromEntries(
      verifiedFields.map((f) => [f.key, text(initial ?? {}, f.proposed) || text(company, f.key)]),
    ),
  );
  const [reason, setReason] = useState(text(initial ?? {}, 'reason'));
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const changed = verifiedFields.filter(
    (f) => text(values, f.key).trim() !== text(company, f.key).trim(),
  );
  const legalChange = changed.some((f) => f.legal);
  const submit = (send: boolean) => {
    if (busy) return;
    const next: Record<string, string> = {};
    for (const f of changed) {
      const field = registrationFields.find((x) => x.key === f.key);
      const error = field ? companyFieldError(field, text(values, f.key)) : undefined;
      if (error) next[f.key] = error;
    }
    if (changed.length === 0) next.form = 'Chưa có thông tin nào khác với hiện tại.';
    if (reason.trim().length < 10) next.reason = 'Nêu lý do thay đổi (ít nhất 10 ký tự).';
    if (documentTypes && send && legalChange && files.length === 0)
      next.files =
        'Đổi tên pháp lý, mã số thuế hoặc ngày thành lập cần đính kèm giấy chứng nhận đăng ký doanh nghiệp hoặc giấy tờ tương đương.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const payload: Row = { reason: reason.trim() };
    for (const f of changed) payload[f.key] = text(values, f.key).trim();
    void onSave(payload, files, send);
  };
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit(Boolean(documentTypes));
      }}
    >
      <p className="text-body text-fg-secondary">
        Chỉ sửa những thông tin cần thay đổi. Thông tin hiện tại được giữ nguyên cho đến khi quản
        trị nền tảng duyệt.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {verifiedFields.map((f) => (
          <TextField
            key={f.key}
            name={f.key}
            label={f.label}
            type={f.key === 'foundedDate' ? 'date' : f.key === 'email' ? 'email' : 'text'}
            inputMode={f.key === 'taxId' || f.key === 'phone' ? 'numeric' : undefined}
            value={text(values, f.key)}
            error={errors[f.key]}
            hint={
              text(values, f.key).trim() !== text(company, f.key).trim()
                ? `Hiện tại: ${text(company, f.key) || 'Không có'}`
                : undefined
            }
            className={f.key === 'address' ? 'sm:col-span-2' : ''}
            onChange={(event) => setValues({ ...values, [f.key]: event.target.value })}
          />
        ))}
      </div>
      <TextAreaField
        label="Lý do thay đổi"
        required
        rows={3}
        maxLength={2000}
        value={reason}
        error={errors.reason}
        onChange={(event) => setReason(event.target.value)}
      />
      {documentTypes ? (
        <AttachmentPicker files={files} types={documentTypes} disabled={busy} onChange={setFiles} />
      ) : null}
      {errors.files ? <Alert tone="danger">{errors.files}</Alert> : null}
      {errors.form ? <Alert tone="warning">{errors.form}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy}>
          {documentTypes ? 'Gửi duyệt' : 'Lưu yêu cầu'}
        </Button>
        {documentTypes ? (
          <Button variant="outline" disabled={busy} onClick={() => submit(false)}>
            Lưu nháp
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export interface DocumentTypeOption {
  code: string;
  name: string;
}
