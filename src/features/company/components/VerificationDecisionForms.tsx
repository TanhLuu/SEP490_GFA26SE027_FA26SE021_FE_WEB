import { useState } from 'react';

import { useResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import { Alert, Button, CheckboxField, SelectField, TextAreaField, TextField } from '@/shared/ui';

import { adminCompanyApi, catalogApi } from '../api/companyApi';
import type { RegistrationDocumentType } from '../model/documentTypes';
import {
  severityLabels,
  verificationFailureMessage,
  type VerificationKind,
} from '../model/verification';
import type { Decision } from '../model/verificationCase';

export function DecisionForm({
  decision,
  kind,
  busy,
  error: failure,
  onCancel,
  onSubmit,
}: {
  decision: Decision;
  kind: VerificationKind;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onSubmit: (body: Row) => void;
}) {
  const [reason, setReason] = useState('');
  const [suspend, setSuspend] = useState(false);
  const [dueDays, setDueDays] = useState('14');
  const [types, setTypes] = useState<string[]>([]);
  const [error, setError] = useState('');
  const catalog = useActiveDocumentTypes(
    decision === 'request-more-info' && kind === 'REVERIFICATION',
  );
  const reasonRequired = decision !== 'approve';
  const titles: Record<Decision, string> = {
    approve:
      kind === 'CHANGE_REQUEST' ? 'Duyệt và áp dụng thông tin mới' : 'Chấp nhận hồ sơ xác minh lại',
    reject: 'Từ chối hồ sơ',
    withdraw: 'Rút yêu cầu xác minh lại',
    'request-more-info': 'Yêu cầu doanh nghiệp bổ sung',
  };
  return (
    <form
      noValidate
      className="space-y-4 rounded-xl border border-border bg-page p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (reasonRequired && reason.trim().length < 5) {
          setError('Cần nhập nội dung (ít nhất 5 ký tự). Doanh nghiệp sẽ đọc được nội dung này.');
          return;
        }
        const days = Number(dueDays);
        if (
          decision === 'request-more-info' &&
          kind === 'REVERIFICATION' &&
          !(days >= 1 && days <= 90)
        ) {
          setError('Hạn nộp phải từ 1 đến 90 ngày.');
          return;
        }
        setError('');
        const body: Row = { reason: reason.trim() || null };
        if (decision === 'reject' && kind === 'REVERIFICATION') body.suspend = suspend;
        if (decision === 'request-more-info' && kind === 'REVERIFICATION') {
          body.dueDays = days;
          if (types.length) body.documentTypes = types;
        }
        onSubmit(body);
      }}
    >
      <p className="font-semibold">{titles[decision]}</p>
      {decision === 'approve' && kind === 'CHANGE_REQUEST' ? (
        <Alert tone="info">
          Thông tin mới sẽ thay thế thông tin hiện tại và được ghi vào lịch sử thay đổi.
        </Alert>
      ) : null}
      <TextAreaField
        label={reasonRequired ? 'Nội dung gửi doanh nghiệp' : 'Ghi chú (không bắt buộc)'}
        required={reasonRequired}
        rows={3}
        maxLength={2000}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      {decision === 'reject' && kind === 'REVERIFICATION' ? (
        <CheckboxField
          label="Đình chỉ hoạt động doanh nghiệp"
          checked={suspend}
          onChange={setSuspend}
        />
      ) : null}
      {decision === 'request-more-info' && kind === 'REVERIFICATION' ? (
        <>
          <TextField
            label="Hạn nộp mới (ngày)"
            type="number"
            min={1}
            max={90}
            value={dueDays}
            onChange={(event) => setDueDays(event.target.value)}
          />
          <DocumentTypePicker
            catalog={catalog}
            value={types}
            onChange={setTypes}
            hint="Để trống nếu giữ nguyên các loại đã yêu cầu."
          />
        </>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {failure && !error ? <Alert tone="danger">{failure}</Alert> : null}
      <div className="flex gap-3">
        <Button type="submit" loading={busy}>
          Xác nhận
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

function useActiveDocumentTypes(enabled: boolean) {
  const resource = useResource<RegistrationDocumentType[]>(
    enabled ? (signal) => catalogApi.activeDocumentTypes(signal) : null,
    [enabled],
  );
  return (Array.isArray(resource.data) ? resource.data : []).filter((x) => x.status === 'ACTIVE');
}

export function DocumentTypePicker({
  catalog,
  value,
  onChange,
  hint,
}: {
  catalog: RegistrationDocumentType[];
  value: string[];
  onChange: (value: string[]) => void;
  hint?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-body font-medium">Giấy tờ cần nộp</legend>
      {hint ? <p className="text-caption text-fg-secondary">{hint}</p> : null}
      {catalog.length === 0 ? (
        <p className="text-caption text-fg-secondary">
          Chưa có loại giấy tờ đang dùng cho doanh nghiệp. Thêm trong danh mục Loại giấy tờ.
        </p>
      ) : null}
      {catalog.map((type) => (
        <CheckboxField
          key={type.code}
          label={type.name}
          checked={value.includes(type.code)}
          onChange={(checked) =>
            onChange(checked ? [...value, type.code] : value.filter((code) => code !== type.code))
          }
        />
      ))}
    </fieldset>
  );
}

/** Platform asks a verified company for documents again. */
export function ReverificationForm({
  companyId,
  onDone,
}: {
  companyId: string;
  onDone: () => void;
}) {
  const catalog = useActiveDocumentTypes(true);
  const resource = useResource<Row>(
    (signal) => adminCompanyApi.company(companyId, signal),
    [companyId],
  );
  const [reason, setReason] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [dueDays, setDueDays] = useState('14');
  const [severity, setSeverity] = useState('NOTICE');
  const [error, setError] = useState('');
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const days = Number(dueDays);
        if (reason.trim().length < 10)
          return setError(
            'Nêu rõ lý do (ít nhất 10 ký tự). Doanh nghiệp sẽ đọc được nội dung này.',
          );
        if (types.length === 0) return setError('Chọn ít nhất một loại giấy tờ cần nộp.');
        if (!(days >= 1 && days <= 90)) return setError('Hạn nộp phải từ 1 đến 90 ngày.');
        setError('');
        void resource
          .mutate((context) =>
            adminCompanyApi.requestReverification(
              companyId,
              { reason: reason.trim(), documentTypes: types, dueDays: days, severity },
              context,
            ),
          )
          .then((result) => {
            if (result.status === 'success') onDone();
          });
      }}
    >
      <TextAreaField
        label="Lý do yêu cầu xác minh lại"
        required
        rows={3}
        maxLength={2000}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      <DocumentTypePicker catalog={catalog} value={types} onChange={setTypes} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Hạn nộp (ngày)"
          type="number"
          min={1}
          max={90}
          value={dueDays}
          onChange={(event) => setDueDays(event.target.value)}
        />
        <SelectField
          label="Mức độ"
          value={severity}
          onChange={(event) => setSeverity(event.target.value)}
          options={Object.entries(severityLabels).map(([value, label]) => ({ value, label }))}
        />
      </div>
      {severity === 'SUSPEND' ? (
        <Alert tone="warning">
          Doanh nghiệp bị đình chỉ ngay. Khi hồ sơ được chấp nhận hoặc yêu cầu được rút, hoạt động
          được khôi phục tự động.
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {resource.error ? (
        <Alert tone="danger">{verificationFailureMessage(resource.error.code)}</Alert>
      ) : null}
      <Button type="submit" loading={resource.busy} disabled={!resource.writable}>
        Gửi yêu cầu xác minh lại
      </Button>
    </form>
  );
}
