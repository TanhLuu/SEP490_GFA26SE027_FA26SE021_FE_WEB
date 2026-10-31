import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import { ActionFeedbackAlert, useResourceAction, type TenantProfile } from '@/features/platform';
import {
  TenantAttachmentList,
  TenantProfileHistory,
  TenantProposalTable,
} from '@/features/platform/components/TenantChangeShared';
import {
  isOpenTenantChange,
  tenantChangeApi,
  tenantChangeStatus,
  tenantVerifiedFields,
  type AssociationDocumentType,
  type TenantChangeInput,
  type TenantChangeRequestView,
  type TenantVerifiedField,
} from '@/features/platform/model/tenantChangeRequests';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  DetailList,
  ErrorBlock,
  FormDialog,
  Icon,
  LoadingBlock,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useTenantPermission } from '../model/useTenantPermission';

type FieldKey = TenantVerifiedField['key'];
type DraftValues = Record<FieldKey | 'reason', string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACCEPTED = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_BYTES = 5 * 1024 * 1024;

/** A chosen evidence file and the association document type it proves. */
export interface TypedFile {
  file: File;
  documentType: string;
}

const typeOptions = (types: readonly AssociationDocumentType[]) => [
  { value: '', label: 'Chọn loại giấy tờ' },
  ...types.map((type) => ({ value: type.code, label: type.name })),
];

function validateDraft(values: DraftValues, current: Record<FieldKey, string | null>) {
  const errors: Partial<Record<FieldKey | 'reason' | 'form', string>> = {};
  const reason = values.reason.trim();
  if (reason.length < 10) errors.reason = 'Vui lòng nêu lý do thay đổi (ít nhất 10 ký tự).';
  else if (reason.length > 2000) errors.reason = 'Lý do tối đa 2.000 ký tự.';
  for (const field of tenantVerifiedFields) {
    const value = values[field.key].trim();
    if (value.length > field.max) errors[field.key] = `${field.label} tối đa ${field.max} ký tự.`;
  }
  const email = values.contactEmail.trim();
  if (email && !EMAIL.test(email)) errors.contactEmail = 'Email không hợp lệ.';
  const phone = values.contactPhone.trim();
  if (phone && !/^0[0-9]{9}$/.test(phone))
    errors.contactPhone = 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.';
  const changed = tenantVerifiedFields.some((field) => {
    const value = values[field.key].trim();
    return value !== '' && value !== (current[field.key] ?? '');
  });
  if (!changed) errors.form = 'Hãy đề nghị ít nhất một thông tin khác với giá trị hiện tại.';
  return errors;
}

/** Empty fields keep the current value; only differing values are proposed. */
function toInput(values: DraftValues): TenantChangeInput {
  const input: TenantChangeInput = { reason: values.reason.trim() };
  for (const field of tenantVerifiedFields) {
    const value = values[field.key].trim();
    input[field.key] = value || null;
  }
  return input;
}

function ChangeRequestDialog({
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
  /** Document types the Super Admin shows to associations. */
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
    Boolean(values.legalName.trim()) && values.legalName.trim() !== current.legalName;

  async function save(send: boolean) {
    const next = validateDraft(values, current);
    if (creating && send && legalChange && files.length === 0)
      next.form =
        'Đổi tên pháp lý cần đính kèm quyết định hoặc giấy tờ chứng minh trước khi gửi duyệt.';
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
    setFileError(
      valid.length < chosen.length ? 'Chỉ nhận PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp.' : null,
    );
    setFiles((list) => [...list, ...valid.map((file) => ({ file, documentType: '' }))].slice(0, 5));
  }

  return (
    <FormDialog
      open
      title={editing ? 'Sửa yêu cầu thay đổi' : 'Đề nghị thay đổi thông tin hiệp hội'}
      description="Chỉ nhập những thông tin muốn đổi; để trống là giữ nguyên. Giá trị mới chỉ áp dụng khi Super Admin duyệt."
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
                PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp, tối đa 5 tệp.
                {legalChange ? ' Bắt buộc khi đổi tên pháp lý.' : ''}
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
                  files.length >= 5 ? 'pointer-events-none opacity-50' : 'hover:bg-subtle'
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
        <div className="flex justify-end gap-2">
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

function OpenRequestCard({
  tenantId,
  view,
  canEdit,
  busy,
  onEdit,
  run,
  types,
}: {
  tenantId: string;
  view: TenantChangeRequestView;
  canEdit: boolean;
  busy: boolean;
  onEdit: () => void;
  types: readonly AssociationDocumentType[];
  run: (task: () => Promise<unknown>, success: string) => Promise<boolean>;
}) {
  const { request } = view;
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [documentType, setDocumentType] = useState('');
  const drafting = request.status === 'AWAITING_TENANT';

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!documentType) {
      setFileError('Chọn loại giấy tờ trước khi đính kèm tệp.');
      return;
    }
    if (!ACCEPTED.includes(file.type) || file.size > MAX_BYTES) {
      setFileError('Chỉ nhận PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp.');
      return;
    }
    setFileError(null);
    await run(
      () =>
        tenantChangeApi.upload(tenantId, request.requestId, request.version, file, documentType),
      'Đã đính kèm tệp.',
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">Yêu cầu thay đổi đang mở</p>
          <StatusBadge {...tenantChangeStatus[request.status]} />
        </div>
        <p className="text-caption text-fg-secondary">
          Tạo lúc {formatDateTime(request.createdAt)}
          {request.submittedAt ? ` · Gửi lúc ${formatDateTime(request.submittedAt)}` : ''}
        </p>
      </div>
      {drafting && !request.decisionReason ? (
        <Alert tone="warning" title="Yêu cầu chưa được gửi">
          Super Admin chỉ thấy và duyệt yêu cầu sau khi bạn bấm “Gửi duyệt”.
        </Alert>
      ) : null}
      {drafting && request.decisionReason ? (
        <Alert tone="warning" title="Nền tảng yêu cầu bổ sung">
          {request.decisionReason}
        </Alert>
      ) : null}
      {request.status === 'SUBMITTED' ? (
        <Alert tone="info">
          Yêu cầu đang chờ Super Admin duyệt. Thông tin hiệp hội giữ nguyên cho tới khi được duyệt.
          Trước khi được duyệt, bạn vẫn có thể rút lại để sửa hoặc hủy yêu cầu.
        </Alert>
      ) : null}
      <TenantProposalTable view={view} />
      <div>
        <p className="mb-1 text-caption font-medium text-fg-secondary">Lý do</p>
        <p className="text-body whitespace-pre-line">{request.reason}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-caption font-medium text-fg-secondary">Tệp chứng minh</p>
        <TenantAttachmentList
          tenantId={tenantId}
          view={view}
          busy={busy}
          onRemove={
            canEdit && drafting
              ? (file) =>
                  void run(
                    () =>
                      tenantChangeApi.removeAttachment(
                        tenantId,
                        request.requestId,
                        file.attachmentId,
                        request.version,
                      ),
                    'Đã xóa tệp.',
                  )
              : undefined
          }
        />
        {fileError ? <Alert tone="danger">{fileError}</Alert> : null}
      </div>
      {canEdit && drafting ? (
        <div className="flex flex-wrap items-end justify-end gap-2">
          <SelectField
            label="Loại giấy tờ của tệp"
            value={documentType}
            options={typeOptions(types)}
            onChange={(event) => setDocumentType(event.target.value)}
          />
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            aria-label="Chọn tệp chứng minh"
            onChange={(event) => void upload(event)}
          />
          <Button variant="outline" disabled={busy} onClick={() => setConfirmCancel(true)}>
            Hủy yêu cầu
          </Button>
          <Button
            variant="outline"
            disabled={busy || view.attachments.length >= 5 || !documentType}
            onClick={() => fileInput.current?.click()}
          >
            Đính kèm tệp
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onEdit}>
            Sửa yêu cầu
          </Button>
          <Button
            loading={busy}
            onClick={() =>
              void run(
                () =>
                  tenantChangeApi.transition(
                    tenantId,
                    request.requestId,
                    'submit',
                    request.version,
                  ),
                'Đã gửi yêu cầu cho Super Admin duyệt.',
              )
            }
          >
            Gửi duyệt
          </Button>
        </div>
      ) : null}
      {canEdit && request.status === 'SUBMITTED' ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => setConfirmCancel(true)}>
            Hủy yêu cầu
          </Button>
          <Button
            variant="secondary"
            loading={busy}
            onClick={() =>
              void run(
                () =>
                  tenantChangeApi.transition(
                    tenantId,
                    request.requestId,
                    'recall',
                    request.version,
                  ),
                'Đã rút yêu cầu về để sửa. Sửa xong hãy bấm “Gửi duyệt” lại.',
              )
            }
          >
            Rút lại để sửa
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmCancel}
        title="Hủy yêu cầu thay đổi?"
        description="Yêu cầu và các tệp đính kèm được giữ lại trong lịch sử nhưng không còn được xét duyệt."
        confirmLabel="Hủy yêu cầu"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() =>
          void run(
            () =>
              tenantChangeApi.transition(tenantId, request.requestId, 'cancel', request.version),
            'Đã hủy yêu cầu thay đổi.',
          ).then(() => setConfirmCancel(false))
        }
      />
    </div>
  );
}

/**
 * Verified identity and contact values of the association. They are read-only here: a change is a
 * request that Super Admin approves (with evidence for a legal name change), and every applied
 * change is kept in an append-only history.
 */
export function TenantVerifiedInfoPanel({
  tenantId,
  profile,
}: {
  tenantId: string;
  profile: TenantProfile;
}) {
  const canEdit = useTenantPermission('TENANT_PROFILE_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.list(tenantId, signal),
    [tenantId],
  );
  const requests = useAsyncResource(loader);
  const typesLoader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.documentTypes(tenantId, signal),
    [tenantId],
  );
  const documentTypes = useAsyncResource(typesLoader);
  const types = documentTypes.data ?? [];
  const reload = requests.reload;
  const action = useResourceAction(reload);
  const [dialog, setDialog] = useState<'create' | 'edit' | null>(null);

  const views = requests.data ?? [];
  // Each request carries the live verified values, so an approval shows without reloading the profile.
  const live = views[0]?.current;
  const current: Record<FieldKey, string | null> = live
    ? {
        legalName: live.legalName,
        displayName: live.displayName,
        shortName: live.shortName,
        contactEmail: live.contactEmail,
        contactPhone: live.contactPhone,
        addressText: live.addressText,
      }
    : {
        legalName: profile.legalName ?? null,
        displayName: profile.displayName,
        shortName: profile.shortName,
        contactEmail: profile.contactEmail,
        contactPhone: profile.contactPhone,
        addressText: profile.addressText,
      };
  const open = views.find((view) => isOpenTenantChange(view.request.status)) ?? null;
  const closed = views.filter((view) => !isOpenTenantChange(view.request.status));

  const run = async (task: () => Promise<unknown>, success: string) =>
    (await action.execute(() => task(), { success })) !== undefined;

  async function save(input: TenantChangeInput, files: TypedFile[], send: boolean) {
    if (dialog === 'edit' && open) {
      const saved = await action.execute(
        () =>
          tenantChangeApi.update(tenantId, open.request.requestId, {
            ...input,
            version: open.request.version,
          }),
        { success: 'Đã lưu yêu cầu thay đổi.' },
      );
      return saved !== undefined;
    }
    // One step for the association: create, attach the chosen files, then send for approval.
    let requestId = '';
    const saved = await action.execute(
      async () => {
        const created = await tenantChangeApi.create(tenantId, input);
        requestId = created.request.requestId;
        let version = created.request.version;
        for (const item of files) {
          await tenantChangeApi.upload(tenantId, requestId, version, item.file, item.documentType);
          version = (await tenantChangeApi.get(tenantId, requestId)).request.version;
        }
        return send ? tenantChangeApi.transition(tenantId, requestId, 'submit', version) : created;
      },
      {
        success: send
          ? 'Đã gửi yêu cầu cho Super Admin duyệt.'
          : 'Đã lưu nháp. Yêu cầu chỉ được xem xét sau khi bạn bấm “Gửi duyệt”.',
      },
    );
    // A failure after creation leaves a draft, which the card below lets the association finish.
    return saved !== undefined || requestId !== '';
  }

  return (
    <div className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      <Alert tone="info">
        Tên, thông tin liên hệ và địa chỉ là thông tin đã được xác minh. Muốn thay đổi, hãy gửi yêu
        cầu để Super Admin duyệt; mã hiệp hội không thay đổi được.
      </Alert>
      <DetailList
        items={tenantVerifiedFields.map((field) => ({
          label: field.label,
          value: current[field.key] || 'Chưa cập nhật',
        }))}
      />
      {requests.status === 'error' && !requests.data ? (
        <ErrorBlock error={requests.error} onRetry={reload} />
      ) : !requests.data ? (
        <LoadingBlock />
      ) : open ? (
        <OpenRequestCard
          tenantId={tenantId}
          view={open}
          canEdit={canEdit}
          busy={action.pending}
          onEdit={() => setDialog('edit')}
          run={run}
          types={types}
        />
      ) : canEdit ? (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => setDialog('create')}>
            Đề nghị thay đổi thông tin
          </Button>
        </div>
      ) : null}
      {closed.length > 0 ? (
        <details className="rounded-lg border border-border p-4">
          <summary className="cursor-pointer font-semibold">
            Yêu cầu đã xử lý ({closed.length})
          </summary>
          <ul className="mt-3 divide-y divide-border">
            {closed.map((view) => (
              <li key={view.request.requestId} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge {...tenantChangeStatus[view.request.status]} />
                  <span className="text-caption text-fg-secondary">
                    {formatDateTime(view.request.decidedAt ?? view.request.updatedAt)}
                  </span>
                </div>
                <TenantProposalTable view={view} />
                {view.request.decisionReason ? (
                  <p className="text-caption text-fg-secondary">
                    Phản hồi của nền tảng: {view.request.decisionReason}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <details className="rounded-lg border border-border p-4">
        <summary className="cursor-pointer font-semibold">Lịch sử thay đổi thông tin</summary>
        <div className="mt-3">
          <TenantProfileHistory tenantId={tenantId} admin={false} />
        </div>
      </details>
      {dialog ? (
        <ChangeRequestDialog
          current={current}
          editing={dialog === 'edit' ? open : null}
          busy={action.pending}
          types={types}
          onClose={() => setDialog(null)}
          onSave={save}
        />
      ) : null}
    </div>
  );
}
