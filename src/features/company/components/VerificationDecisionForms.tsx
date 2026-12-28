import { useState } from 'react';

import { useResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, DocumentGroupPicker, TextAreaField } from '@/shared/ui';
import { ConsequenceAlert } from '@/shared/ui/ConsequenceAlert';
import { documentRequestTerms } from '@/shared/utils/documentRequest';

import { adminCompanyApi, catalogApi } from '../api/companyApi';
import type { RegistrationDocumentType } from '../model/documentTypes';
import { verificationFailureMessage, type VerificationKind } from '../model/verification';
import {
  MAX_REQUESTED_TYPES,
  type CaseConsequences,
  type Decision,
} from '../model/verificationCase';

export function DecisionForm({
  decision,
  kind,
  consequences,
  selfSubmitted = false,
  requested = [],
  busy,
  loading = false,
  error: failure,
  onRetry,
  onCancel,
  onSubmit,
}: {
  decision: Decision;
  kind: VerificationKind;
  /** What each decision does now, computed by the service; null while the case takes no decision. */
  consequences: CaseConsequences | null | undefined;
  /** Optional documents the company added on its own: it never suspends and its list stays the company's. */
  selfSubmitted?: boolean;
  /** Codes of the documents the request asks for now. */
  requested?: string[];
  busy: boolean;
  loading?: boolean;
  error?: string;
  onRetry: () => void;
  onCancel: () => void;
  onSubmit: (body: Row) => void;
}) {
  const [reason, setReason] = useState('');
  const [edited, setEdited] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const picksDocuments =
    decision === 'request-more-info' && kind === 'REVERIFICATION' && !selfSubmitted;
  const catalog = useActiveDocumentTypes(picksDocuments);
  // The list starts as what the request asks for now; its mandatory documents always stay in it.
  const locked = catalog.types
    .filter((type) => type.isRequired && requested.includes(type.code))
    .map((type) => type.code);
  // Kept to one group: an older request that mixes both goes on with its mandatory documents only.
  const asked = locked.length > 0 ? locked : requested;
  const types = edited ? [...new Set([...locked, ...edited])] : asked;
  const changed = types.length !== asked.length || types.some((code) => !asked.includes(code));
  const typesError = !changed
    ? ''
    : types.length === 0
      ? 'Vui lòng chọn ít nhất 1 loại giấy tờ.'
      : types.length > MAX_REQUESTED_TYPES
        ? `Mỗi yêu cầu tối đa ${MAX_REQUESTED_TYPES} loại giấy tờ. Đang chọn ${types.length} loại, hãy bỏ bớt ${types.length - MAX_REQUESTED_TYPES} loại.`
        : '';
  const mandatory = catalog.types.some((type) => type.isRequired && types.includes(type.code));
  const consequence = {
    approve: consequences?.approve,
    reject: consequences?.reject,
    withdraw: consequences?.withdraw,
    'request-more-info': !changed
      ? consequences?.requestMoreInfo
      : mandatory
        ? consequences?.requestMoreInfoMandatory
        : consequences?.requestMoreInfoOptional,
  }[decision];
  const reasonRequired = decision !== 'approve';
  const titles: Record<Decision, string> = {
    approve:
      kind === 'CHANGE_REQUEST'
        ? 'Duyệt và áp dụng thông tin mới'
        : selfSubmitted
          ? 'Duyệt giấy tờ doanh nghiệp tự bổ sung'
          : 'Chấp nhận hồ sơ xác minh lại',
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
          setError(
            'Vui lòng nhập nội dung (ít nhất 5 ký tự). Doanh nghiệp sẽ đọc được nội dung này.',
          );
          return;
        }
        if (typesError || !consequence) return;
        setError('');
        const body: Row = { reason: reason.trim() || null, consequence: consequence.code };
        // An unchanged list is left out: the service then keeps what the request asks for.
        if (picksDocuments && changed) body.documentTypes = types;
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
      <ConsequenceAlert
        owner="Doanh nghiệp"
        consequence={consequence}
        selfSubmitted={selfSubmitted}
        loading={loading}
        onRetry={onRetry}
      />
      {picksDocuments ? (
        <>
          <DocumentTypePicker
            catalog={catalog}
            value={types}
            onChange={setEdited}
            locked={locked}
            label="Giấy tờ yêu cầu xác minh"
            hint={`Đây là toàn bộ giấy tờ doanh nghiệp phải có khi nộp lại, tối đa ${MAX_REQUESTED_TYPES} loại. Giấy tờ bắt buộc không bỏ được. Bỏ chọn một loại không xóa tệp đã nộp.`}
          />
          {typesError ? <Alert tone="danger">{typesError}</Alert> : null}
        </>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {failure && !error ? <Alert tone="danger">{failure}</Alert> : null}
      <div className="flex gap-3">
        <Button
          type="submit"
          loading={busy}
          disabled={typesError !== '' || !consequence || loading}
        >
          Xác nhận
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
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
  const loaded = Array.isArray(resource.data) ? resource.data : null;
  return {
    types: (loaded ?? []).filter((x) => x.status === 'ACTIVE'),
    /** A list that could not be read must not look like an empty catalog. */
    state: loaded ? 'READY' : resource.error ? 'FAILED' : 'LOADING',
    reload: resource.reload,
  } as const;
}

function DocumentTypePicker({
  catalog,
  value,
  onChange,
  hint,
  label = 'Giấy tờ cần nộp',
  locked = [],
}: {
  catalog: ReturnType<typeof useActiveDocumentTypes>;
  value: string[];
  onChange: (value: string[]) => void;
  hint?: string;
  label?: string;
  /** Codes that stay selected. */
  locked?: string[];
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-body font-medium">{label}</legend>
      {hint ? <p className="text-caption text-fg-secondary">{hint}</p> : null}
      {catalog.state === 'LOADING' ? (
        <p role="status" className="text-caption text-fg-secondary">
          Đang tải danh mục giấy tờ…
        </p>
      ) : null}
      {catalog.state === 'FAILED' ? (
        <Alert tone="danger">
          <p>Chưa tải được danh mục giấy tờ.</p>
          <Button variant="outline" className="mt-2" onClick={catalog.reload}>
            Thử lại
          </Button>
        </Alert>
      ) : null}
      {catalog.state === 'READY' && catalog.types.length === 0 ? (
        <p className="text-caption text-fg-secondary">
          Chưa có loại giấy tờ đang dùng cho doanh nghiệp. Thêm trong danh mục Loại giấy tờ.
        </p>
      ) : null}
      <DocumentGroupPicker
        items={catalog.types.map((type) => ({
          code: type.code,
          name: type.name,
          mandatory: type.isRequired,
        }))}
        value={value}
        onChange={onChange}
        locked={locked}
      />
    </fieldset>
  );
}

/** What the company risks with the documents chosen so far; nothing until one is chosen. */
function RequestTerms({
  catalog,
  types,
}: {
  catalog: ReturnType<typeof useActiveDocumentTypes>;
  types: string[];
}) {
  const chosen = catalog.types.filter((type) => types.includes(type.code));
  if (chosen.length === 0) return null;
  const mandatory = chosen.some((type) => type.isRequired);
  return (
    <Alert tone={mandatory ? 'warning' : 'info'}>
      {documentRequestTerms('Doanh nghiệp', mandatory)}
    </Alert>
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
  const [error, setError] = useState('');
  function close() {
    setReason('');
    setTypes([]);
    setError('');
    onClose();
  }
  function submit() {
    if (types.length < 1 || types.length > MAX_REQUESTED_TYPES)
      return setError(`Vui lòng chọn từ 1 đến ${MAX_REQUESTED_TYPES} loại giấy tờ.`);
    if (reason.trim().length < 10) return setError('Vui lòng nhập lý do ít nhất 10 ký tự.');
    setError('');
    void resource
      .mutate((context) =>
        adminCompanyApi.requestReverification(
          companyId,
          { reason: reason.trim(), documentTypes: types },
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
        <RequestTerms catalog={catalog} types={types} />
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
