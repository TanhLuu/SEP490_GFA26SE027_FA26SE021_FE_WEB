import { useId, useState } from 'react';
import { Button, TextField } from '@/shared/ui';
import { text, type Row } from '@/shared/types/records';
import { companyFieldError } from '../model/companyProfileValidation';
import { profileFields, registrationFields } from '../model/companyContracts';
import { IndustrySelection } from './IndustrySelection';
import { rows } from '@/shared/types/records';

const GROUPS = [
  {
    title: 'Thông tin doanh nghiệp',
    hint: 'Nhập theo giấy chứng nhận đăng ký doanh nghiệp.',
    keys: ['taxId', 'legalName', 'displayName', 'foundedDate'],
  },
  {
    title: 'Thông tin liên hệ',
    hint: 'Thông tin liên hệ của doanh nghiệp, có thể khác tài khoản đăng nhập.',
    keys: ['email', 'phone', 'address'],
  },
  {
    title: 'Giới thiệu',
    hint: 'Mô tả hoạt động của doanh nghiệp, từ 10 đến 4.000 ký tự.',
    keys: ['description'],
  },
];

/** Business-facing form; storage references are preserved internally, never requested as manual input. */
export function BusinessRegistrationForm({
  initial = {},
  busy = false,
  profileOnly = false,
  onSave,
  submitLabel = 'Lưu thông tin',
}: {
  initial?: Row;
  busy?: boolean;
  profileOnly?: boolean;
  submitLabel?: string;
  onSave: (values: Row) => Promise<void> | void;
}) {
  const id = useId();
  const fields = profileOnly ? profileFields : registrationFields;
  const [values, setValues] = useState<Row>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [industries, setIndustries] = useState(() =>
    rows(initial.industries ?? []).map((item) => ({
      industryId: text(item, 'industryId'),
      name: text(item, 'name'),
    })),
  );
  return (
    <form
      noValidate
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const next: Record<string, string> = {};
        const payload: Row = {};
        for (const field of fields) {
          const value = text(values, field.key).trim();
          payload[field.key] = value || null;
          const error = companyFieldError(field, value);
          if (error) next[field.key] = error;
        }
        setErrors(next);
        if (Object.keys(next).length) {
          const firstKey = Object.keys(next)[0];
          const first = firstKey ? event.currentTarget.elements.namedItem(firstKey) : null;
          if (first instanceof HTMLElement) first.focus();
          return;
        }
        if (!profileOnly) payload.industryIds = industries.map((item) => item.industryId);
        void onSave(payload);
      }}
    >
      {GROUPS.map((group) => (
        <fieldset key={group.title} disabled={busy} className="min-w-0 space-y-4">
          <legend className="text-h3 font-semibold text-fg">{group.title}</legend>
          <p className="text-caption text-fg-secondary">{group.hint}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.keys.map((key) => {
              const field = fields.find((candidate) => candidate.key === key);
              if (!field) return null;
              return field.kind === 'multiline' ? (
                <div key={key} className="sm:col-span-2">
                  <label htmlFor={id + key} className="mb-2 block text-body font-medium">
                    {field.label}
                    {field.required ? ' *' : ''}
                  </label>
                  <textarea
                    id={id + key}
                    name={key}
                    rows={4}
                    required={field.required}
                    maxLength={field.max}
                    value={text(values, key)}
                    onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                    className="w-full rounded-md border border-border bg-surface p-3 text-body focus:outline-none focus:ring-2 focus:ring-focus"
                    aria-invalid={!!errors[key]}
                    aria-describedby={errors[key] ? id + key + '-error' : undefined}
                  />
                  {errors[key] ? (
                    <p id={id + key + '-error'} role="alert" className="text-caption text-danger">
                      {errors[key]}
                    </p>
                  ) : null}
                </div>
              ) : (
                <TextField
                  key={key}
                  name={key}
                  label={field.label}
                  required={field.required}
                  maxLength={field.max}
                  error={errors[key]}
                  type={
                    field.kind === 'date'
                      ? 'date'
                      : field.kind === 'email'
                        ? 'email'
                        : key === 'phone'
                          ? 'tel'
                          : 'text'
                  }
                  inputMode={key === 'taxId' || key === 'phone' ? 'numeric' : undefined}
                  value={text(values, key)}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                  className={key === 'address' ? 'sm:col-span-2' : ''}
                />
              );
            })}
          </div>
        </fieldset>
      ))}
      {!profileOnly ? (
        <IndustrySelection value={industries} onChange={setIndustries} disabled={busy} />
      ) : null}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-5">
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
        {!profileOnly ? (
          <p className="text-caption text-fg-secondary">Lưu thông tin chưa gửi hồ sơ xét duyệt.</p>
        ) : null}
      </div>
    </form>
  );
}
