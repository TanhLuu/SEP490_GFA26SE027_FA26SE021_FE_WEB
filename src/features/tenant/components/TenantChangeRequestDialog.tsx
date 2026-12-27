import { useState, type ChangeEvent } from 'react';
import {
  tenantVerifiedFields,
  type AssociationDocumentType,
  type TenantChangeInput,
  type TenantChangeRequestView,
  type TenantVerifiedField,
} from '@/features/platform';

import {
  Alert,
  Button,
  FormDialog,
  Icon,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { normalizePhone, validatePhone } from '@/shared/validation/phone';
import { issuableTaxId, TAX_ID_RULE } from '@/shared/validation/taxId';
import { ACCEPTED, MAX_BYTES, MAX_FILES, typeOptions } from '../model/tenantChangeFiles';

export type FieldKey = TenantVerifiedField['key'];

export type DraftValues = Record<FieldKey | 'reason', string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A chosen evidence file and the association document type it proves. */
export interface TypedFile {
  file: File;
  documentType: string;
}

/** The value as it is sent: trimmed, and a phone as its ten digits. */
function sentValue(values: DraftValues, key: FieldKey) {
  const value = values[key].trim();
  return key === 'contactPhone' ? normalizePhone(value) : value;
}

function validateDraft(values: DraftValues, current: Record<FieldKey, string | null>) {
  const errors: Partial<Record<FieldKey | 'reason' | 'form', string>> = {};
  const reason = values.reason.trim();
  if (reason.length < 10) errors.reason = 'Vui lòng nêu lý do thay đổi (ít nhất 10 ký tự).';
  else if (reason.length > 2000) errors.reason = 'Lý do tối đa 2.000 ký tự.';
  for (const field of tenantVerifiedFields) {
    const value = sentValue(values, field.key);
    if (value.length > field.max) errors[field.key] = `${field.label} tối đa ${field.max} ký tự.`;
  }
  const email = values.contactEmail.trim();
  if (email && !EMAIL.test(email)) errors.contactEmail = 'Email không hợp lệ.';
  const taxId = values.taxId.trim();
  if (taxId && taxId !== (current.taxId ?? '') && !issuableTaxId(taxId)) errors.taxId = TAX_ID_RULE;
  const invalidPhone = validatePhone(values.contactPhone);
  if (invalidPhone) errors.contactPhone = invalidPhone;
  const changed = tenantVerifiedFields.some((field) => {
    const value = sentValue(values, field.key);
    return value !== '' && value !== (current[field.key] ?? '');
  });
  if (!changed) errors.form = 'Hãy đề nghị ít nhất một thông tin khác với giá trị hiện tại.';
  return errors;
}

/** Empty fields keep the current value; only differing values are proposed. */
function toInput(values: DraftValues): TenantChangeInput {
  const input: TenantChangeInput = { reason: values.reason.trim() };
  for (const field of tenantVerifiedFields) {
    const value = sentValue(values, field.key);
    input[field.key] = value || null;
  }
  return input;
}

export function ChangeRequestDialog({
  current,
  editing,
  busy,
  types,
  onClose,
  onSave,
}: {
  current: Record<FieldKey, string | null>;
  editing: TenantChangeRequestView | null;
  busy: boolean;
  /** Document types the platform shows to associations. */
  types: readonly AssociationDocumentType[];
  onClose: () => void;
  /** Creating takes files right away and can send the request in the same step. */
  onSave: (input: TenantChangeInput, files: TypedFile[], send: boolean) => Promise<boolean>;
}) {
  const [values, setValues] = useState<DraftValues>(() => {
    const initial = { reason: editing?.request.reason ?? '' } as DraftValues;
    for (const field of tenantVerifiedFields)
      initial[field.key] = editing?.request[field.proposed] ?? '';
    return initial;
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateDraft>>({});
  const [files, setFiles] = useState<TypedFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const creating = editing === null;
  const legalChange =
    (Boolean(values.legalName.trim()) && values.legalName.trim() !== current.legalName) ||
    (Boolean(values.taxId.trim()) && values.taxId.trim() !== (current.taxId ?? ''));

  async function save(send: boolean) {
    const next = validateDraft(values, current);
    if (creating && send && legalChange && files.length === 0)
      next.form =
        'Đổi tên pháp lý hoặc mã số thuế cần đính kèm quyết định hoặc giấy tờ chứng minh trước khi gửi duyệt.';
    if (files.some((item) => !item.documentType))
      next.form = 'Chọn loại giấy tờ cho từng tệp đính kèm.';
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (await onSave(toInput(values), files, send)) onClose();
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = '';
    const valid = chosen.filter((file) => ACCEPTED.includes(file.type) && file.size <= MAX_BYTES);
    const added = valid.slice(0, MAX_FILES - files.length);
    const refused = [
      valid.length < chosen.length ? 'Chỉ nhận PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp.' : '',
      added.length < valid.length
        ? `Mỗi yêu cầu tối đa ${MAX_FILES} tệp nên ${valid.length - added.length} tệp chưa được thêm.`
        : '',
    ];
    setFileError(refused.filter(Boolean).join(' ') || null);
    setFiles([...files, ...added.map((file) => ({ file, documentType: '' }))]);
  }

  return (
    <FormDialog
      open
      title={editing ? 'Sửa yêu cầu thay đổi' : 'Đề nghị thay đổi thông tin hiệp hội'}
      description="Chỉ nhập những thông tin muốn đổi; để trống là giữ nguyên. Giá trị mới chỉ áp dụng khi nền tảng duyệt."
      busy={busy}
      dismissOnBackdrop={false}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save(creating);
        }}
        className="flex flex-col gap-4"
      >
        {errors.form ? <Alert tone="danger">{errors.form}</Alert> : null}
        <fieldset disabled={busy} className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            {tenantVerifiedFields
              .filter((field) => field.key !== 'addressText')
              .map((field) => (
                <TextField
                  key={field.key}
                  label={`${field.label} mới`}
                  name={field.key}
                  type={
                    field.key === 'contactEmail'
                      ? 'email'
                      : field.key === 'contactPhone'
                        ? 'tel'
                        : 'text'
                  }
                  maxLength={field.max}
                  hint={`Hiện tại: ${current[field.key] || 'Không có'}`}
                  value={values[field.key]}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                  error={errors[field.key]}
                />
              ))}
          </div>
          <TextAreaField
            label="Địa chỉ mới"
            name="addressText"
            rows={2}
            maxLength={500}
            hint={`Hiện tại: ${current.addressText || 'Không có'}`}
            value={values.addressText}
            onChange={(event) => setValues({ ...values, addressText: event.target.value })}
            error={errors.addressText}
          />
          <TextAreaField
            label="Lý do thay đổi"
            name="reason"
            required
            rows={3}
            maxLength={2000}
            hint="Ví dụ: theo quyết định đổi tên số …, hoặc đổi người phụ trách liên hệ."
            value={values.reason}
            onChange={(event) => setValues({ ...values, reason: event.target.value })}
            error={errors.reason}
          />
          {creating ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
              <p className="font-semibold">Tệp chứng minh</p>
              <p className="text-caption text-fg-secondary">
                PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp, tối đa {MAX_FILES} tệp.
                {legalChange ? ' Bắt buộc khi đổi tên pháp lý hoặc mã số thuế.' : ''}
              </p>
              {files.length > 0 ? (
                <ul className="divide-y divide-border rounded-md border border-border">
                  {files.map((item, index) => (
                    <li
                      key={`${item.file.name}-${index}`}
                      className="flex flex-wrap items-end gap-3 px-3 py-2"
                    >
                      <span className="min-w-0 flex-1 truncate">{item.file.name}</span>
                      <SelectField
                        label="Loại giấy tờ"
                        value={item.documentType}
                        options={typeOptions(types)}
                        onChange={(event) =>
                          setFiles((list) =>
                            list.map((entry, i) =>
                              i === index ? { ...entry, documentType: event.target.value } : entry,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        onClick={() => setFiles((list) => list.filter((_, i) => i !== index))}
                      >
                        Bỏ tệp
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <label
                className={`inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-border-strong px-4 py-2 text-sm font-semibold ${
                  files.length >= MAX_FILES ? 'pointer-events-none opacity-50' : 'hover:bg-subtle'
                }`}
              >
                <Icon name="upload" className="h-4 w-4" />
                Chọn tệp đính kèm
                <input
                  type="file"
                  multiple
                  className="sr-only"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  onChange={choose}
                />
              </label>
              {fileError ? <Alert tone="danger">{fileError}</Alert> : null}
            </div>
          ) : null}
        </fieldset>
        <div className="management-form-actions">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Đóng
          </Button>
          {creating ? (
            <Button variant="secondary" disabled={busy} onClick={() => void save(false)}>
              Lưu nháp
            </Button>
          ) : null}
          <Button type="submit" loading={busy}>
            {creating ? 'Gửi duyệt' : 'Lưu yêu cầu'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
