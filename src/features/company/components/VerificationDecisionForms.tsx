import { useState } from 'react';

import { useResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';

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
  enforced = false,
  busy,
  error: failure,
  onCancel,
  onSubmit,
}: {
  decision: Decision;
  kind: VerificationKind;
  /** The request is enforced: rejecting it suspends the company and opens a new request. */
  enforced?: boolean;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onSubmit: (body: Row) => void;
}) {
  const [reason, setReason] = useState('');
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
        setError('');
        const body: Row = { reason: reason.trim() || null };
        if (decision === 'request-more-info' && kind === 'REVERIFICATION') {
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
        enforced ? (
          <Alert tone="warning">
            Doanh nghiệp bị tạm đình chỉ ngay và nhận một yêu cầu mới để nộp lại các giấy tờ này
            (hạn 14 ngày). Khi hồ sơ mới được chấp nhận, doanh nghiệp tự hoạt động lại.
          </Alert>
        ) : (
          <Alert tone="info">
            Yêu cầu ở mức chỉ nhắc: hồ sơ được đóng, doanh nghiệp không bị tạm đình chỉ.
          </Alert>
        )
      ) : null}
      {decision === 'request-more-info' && kind === 'REVERIFICATION' ? (
        <>
          <Alert tone="info">Doanh nghiệp có 14 ngày kể từ lúc yêu cầu bổ sung.</Alert>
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

function DocumentTypePicker({
  catalog,
  value,
  onChange,
  hint,
  label = 'Giấy tờ cần nộp',
}: {
  catalog: RegistrationDocumentType[];
  value: string[];
  onChange: (value: string[]) => void;
  hint?: string;
  label?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-body font-medium">{label}</legend>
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

/** Platform asks a verified company for documents again (same layout as the association request). */
export function ReverificationDialog({
  companyId,
  open,
  onClose,
  onDone,
}: {
  companyId: string;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const catalog = useActiveDocumentTypes(open);
  const resource = useResource<Row>(
    (signal) => adminCompanyApi.company(companyId, signal),
    [companyId],
  );
  const [reason, setReason] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [dueDays, setDueDays] = useState('14');
  const [severity, setSeverity] = useState('NOTICE');
  const [error, setError] = useState('');
  // A document every company must hold is always enforced.
  const mandatory = catalog.some((type) => type.isRequired && types.includes(type.code));
  function close() {
    setReason('');
    setTypes([]);
    setDueDays('14');
    setSeverity('NOTICE');
    setError('');
    onClose();
  }
  function submit() {
    const days = Number(dueDays);
    if (types.length < 1 || types.length > 10) return setError('Chọn từ 1 đến 10 loại giấy tờ.');
    if (!Number.isInteger(days) || days < 1 || days > 14)
      return setError('Hạn nộp từ 1 đến 14 ngày.');
    if (reason.trim().length < 10) return setError('Nhập lý do ít nhất 10 ký tự.');
    setError('');
    void resource
      .mutate((context) =>
        adminCompanyApi.requestReverification(
          companyId,
          {
            reason: reason.trim(),
            documentTypes: types,
            dueDays: days,
            severity: mandatory ? 'SUSPEND' : severity,
          },
          context,
        ),
      )
      .then((result) => {
        if (result.status !== 'success') return;
        close();
        onDone();
      });
  }
  return (
    <ConfirmDialog
      open={open}
      title="Yêu cầu doanh nghiệp xác minh lại"
      description="Doanh nghiệp nhận thông báo và nộp lại các loại giấy tờ được chọn trước hạn."
      confirmLabel="Gửi yêu cầu"
      confirmVariant="primary"
      busy={resource.busy}
      confirmDisabled={!resource.writable}
      onCancel={close}
      onConfirm={submit}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {resource.error ? (
        <Alert tone="danger">{verificationFailureMessage(resource.error.code)}</Alert>
      ) : null}
      <div className="flex flex-col gap-3">
        <DocumentTypePicker
          label="Giấy tờ cần nộp lại"
          catalog={catalog}
          value={types}
          onChange={setTypes}
        />
        <TextField
          label="Hạn nộp (ngày)"
          type="number"
          min={1}
          max={14}
          value={dueDays}
          onChange={(event) => setDueDays(event.target.value)}
        />
        <SelectField
          label="Mức độ"
          value={mandatory ? 'SUSPEND' : severity}
          disabled={mandatory}
          hint={
            mandatory
              ? 'Có giấy tờ bắt buộc nên yêu cầu luôn ở mức tạm đình chỉ nếu quá hạn.'
              : undefined
          }
          onChange={(event) => setSeverity(event.target.value)}
          options={Object.entries(severityLabels).map(([value, label]) => ({ value, label }))}
        />
        {mandatory || severity === 'SUSPEND' ? (
          <Alert tone="warning">
            Doanh nghiệp bị tạm đình chỉ nếu quá hạn mà chưa nộp, hoặc nếu hồ sơ bị từ chối. Khi hồ
            sơ được chấp nhận, hoạt động được khôi phục tự động.
          </Alert>
        ) : null}
        <TextAreaField
          label="Lý do"
          rows={3}
          maxLength={2000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
    </ConfirmDialog>
  );
}
