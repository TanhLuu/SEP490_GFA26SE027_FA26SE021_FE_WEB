import { useState } from 'react';
import { Link } from 'react-router';
import { apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  ConfirmDialog,
  FormDialog,
  Icon,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { COMPANY_API, registrationFields } from '../model/companyContracts';
import { companyFieldError } from '../model/companyProfileValidation';
import {
  formatDate,
  formatDay,
  historyFieldLabels,
  isOpen,
  list,
  kindLabels,
  statusLabels,
  statusTones,
  uploadTypes,
  verificationFailureMessage,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';
import { DocumentUpload } from './DocumentFiles';
import { documentFileError } from './documentFileRules';
import { DocumentViewButton } from './DocumentPreview';
import type { useVerificationCases } from '../model/useVerificationCases';

const caseOf = (view: Row) => row(view.case);

interface DocumentTypeOption {
  code: string;
  name: string;
}

/** Header notice while the platform waits for documents or reviews a change request. */
export function VerificationBanner({ cases }: { cases: Row[] }) {
  const reverification = cases.find(
    (view) =>
      text(caseOf(view), 'kind') === 'REVERIFICATION' && isOpen(text(caseOf(view), 'status')),
  );
  const change = cases.find(
    (view) =>
      text(caseOf(view), 'kind') === 'CHANGE_REQUEST' && isOpen(text(caseOf(view), 'status')),
  );
  if (!reverification && !change) return null;
  const pending = change ? (text(caseOf(change), 'status') as VerificationStatus) : null;
  const link = (
    <Link className="font-semibold text-primary underline" to="?section=verification">
      Mở hồ sơ xác minh
    </Link>
  );
  if (reverification) {
    const item = caseOf(reverification);
    const waiting = text(item, 'status') === 'AWAITING_OWNER';
    return (
      <Alert
        tone={reverification.overdue === true ? 'danger' : 'warning'}
        title="Yêu cầu xác minh lại"
      >
        {waiting
          ? `Quản trị nền tảng yêu cầu nộp lại giấy tờ trước ${formatDate(item.dueAt)}.`
          : 'Hồ sơ xác minh lại đã được nộp và đang chờ quản trị nền tảng xem xét.'}{' '}
        {link}
      </Alert>
    );
  }
  return (
    <Alert tone="info" title="Yêu cầu thay đổi thông tin">
      {pending ? statusLabels[pending] : ''}. Thông tin hiện tại được giữ nguyên cho đến khi được
      duyệt. {link}
    </Alert>
  );
}

/** Description is the only free text value; the stored logo reference is preserved. */
export function FreeProfileForm({
  company,
  busy,
  onSave,
}: {
  company: Row;
  busy: boolean;
  onSave: (values: Row) => Promise<void> | void;
}) {
  const [description, setDescription] = useState(text(company, 'description'));
  const [error, setError] = useState('');
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        const field = registrationFields.find((x) => x.key === 'description');
        const invalid = field ? companyFieldError(field, description) : undefined;
        setError(invalid ?? '');
        if (invalid || busy) return;
        void onSave({
          description: description.trim(),
          logoObjectKey: text(company, 'logoObjectKey') || null,
          version: version(company),
        });
      }}
    >
      <Alert tone="info">
        Tên, mã số thuế, thông tin liên hệ và ngày thành lập được quản trị nền tảng xác minh. Muốn
        thay đổi, hãy gửi yêu cầu ở mục “Xác minh & thay đổi”.
      </Alert>
      <TextAreaField
        label="Giới thiệu"
        required
        rows={6}
        maxLength={4000}
        value={description}
        error={error}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Button type="submit" loading={busy}>
        Lưu giới thiệu
      </Button>
    </form>
  );
}

export interface PendingFile {
  id: string;
  file: File;
  type: string;
}

/** Files chosen in the request form; they are uploaded right after the request is created. */
function AttachmentPicker({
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

function ChangeRequestForm({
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

/** One case: what it asks for, its documents, its timeline and the owner's actions. */
function OwnerCaseCard({
  view,
  company,
  base,
  busy,
  mutate,
  reload,
}: {
  view: Row;
  company: Row;
  base: string;
  busy: boolean;
  mutate: (target: string, body: unknown, method?: 'POST' | 'PUT' | 'DELETE') => Promise<unknown>;
  reload: () => void;
}) {
  const item = caseOf(view);
  const caseId = text(item, 'caseId');
  const kind = text(item, 'kind') as VerificationKind;
  const status = text(item, 'status') as VerificationStatus;
  const awaiting = status === 'AWAITING_OWNER';
  const path = `${base}/verification-cases/${caseId}`;
  const [editing, setEditing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const proposals = verifiedFields.filter((f) => text(item, f.proposed));
  const documents = rows(view.documents);
  return (
    <RecordPanel
      title={
        <span className="flex flex-wrap items-center gap-3">
          <span>{kindLabels[kind]}</span>
          <StatusBadge label={statusLabels[status]} tone={statusTones[status]} />
          {view.overdue === true ? <StatusBadge label="Quá hạn nộp" tone="danger" /> : null}
        </span>
      }
    >
      <div className="space-y-5">
        {awaiting && kind === 'CHANGE_REQUEST' ? (
          <Alert tone="warning" title="Yêu cầu chưa được gửi">
            Quản trị nền tảng chỉ thấy và duyệt yêu cầu sau khi bạn bấm “Gửi duyệt”. Bổ sung giấy tờ
            bên dưới nếu cần.
          </Alert>
        ) : null}
        {status === 'SUBMITTED' || status === 'UNDER_REVIEW' ? (
          <Alert tone="info">
            Đã gửi. Quản trị nền tảng đang xem xét yêu cầu này.
            {kind === 'CHANGE_REQUEST'
              ? ' Trước khi được duyệt, bạn vẫn có thể rút lại để sửa hoặc hủy yêu cầu.'
              : ''}
          </Alert>
        ) : null}
        {kind === 'REVERIFICATION' ? (
          <Alert tone="warning" title="Nội dung từ quản trị nền tảng">
            {text(item, 'decisionReason') || text(item, 'reason')}
            {item.dueAt ? ` Hạn nộp: ${formatDate(item.dueAt)}.` : ''}
          </Alert>
        ) : (
          <>
            <p className="text-body">
              <span className="font-semibold">Lý do:</span> {text(item, 'reason')}
            </p>
            {text(item, 'decisionReason') ? (
              <Alert
                tone={status === 'REJECTED' ? 'danger' : 'warning'}
                title="Phản hồi của quản trị nền tảng"
              >
                {text(item, 'decisionReason')}
              </Alert>
            ) : null}
            <ProposalTable proposals={proposals} item={item} current={company} />
          </>
        )}
        {kind === 'REVERIFICATION' ? (
          <div>
            <p className="mb-2 font-semibold">Giấy tờ được yêu cầu</p>
            <ul className="list-disc space-y-1 pl-5 text-body">
              {rows(view.requestedDocuments).map((doc) => (
                <li key={text(doc, 'code')}>{text(doc, 'name')}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div>
          <p className="mb-2 font-semibold">Giấy tờ đã tải lên</p>
          {documents.length === 0 ? (
            <p className="text-body text-fg-secondary">Chưa có giấy tờ.</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {documents.map((doc) => (
                <li
                  key={text(doc, 'documentId')}
                  className="flex items-center justify-between gap-3 p-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{text(doc, 'fileName')}</span>
                    <span className="text-caption text-fg-secondary">
                      {text(doc, 'documentTypeName')} · {formatDate(doc.uploadedAt)}
                      {doc.submitted === true ? ' · Đã nộp' : ''}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <DocumentViewButton
                      path={`${path}/documents/${text(doc, 'documentId')}/view`}
                      name={text(doc, 'fileName')}
                    />
                    {awaiting && doc.submitted !== true ? (
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          void mutate(
                            `${path}/documents/${text(doc, 'documentId')}`,
                            { version: version(item) },
                            'DELETE',
                          )
                        }
                      >
                        Xóa
                      </Button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {awaiting ? (
          <DocumentUpload
            path={path}
            version={version(item)}
            catalogTypes={uploadTypes(view)}
            documentCount={documents.length}
            uploadedTypes={documents
              .filter((doc) => doc.submitted !== true)
              .map((doc) => text(doc, 'documentType'))}
            disabled={busy}
            onUploaded={reload}
          />
        ) : null}
        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          {awaiting ? (
            <Button
              disabled={busy}
              onClick={() => void mutate(`${path}/submit`, { version: version(item) })}
            >
              {kind === 'CHANGE_REQUEST'
                ? item.submittedAt
                  ? 'Gửi duyệt lại'
                  : 'Gửi duyệt'
                : item.submittedAt
                  ? 'Nộp lại hồ sơ'
                  : 'Nộp hồ sơ'}
            </Button>
          ) : null}
          {awaiting && kind === 'CHANGE_REQUEST' ? (
            <Button variant="outline" disabled={busy} onClick={() => setEditing(true)}>
              Sửa yêu cầu
            </Button>
          ) : null}
          {kind === 'CHANGE_REQUEST' && (status === 'SUBMITTED' || status === 'UNDER_REVIEW') ? (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void mutate(`${path}/recall`, { version: version(item) })}
            >
              Rút lại để sửa
            </Button>
          ) : null}
          {kind === 'CHANGE_REQUEST' && isOpen(status) ? (
            <Button variant="danger" disabled={busy} onClick={() => setConfirmCancel(true)}>
              Hủy yêu cầu
            </Button>
          ) : null}
        </div>
        <ConfirmDialog
          open={confirmCancel}
          title="Hủy yêu cầu thay đổi?"
          description="Yêu cầu không còn được xét duyệt; thông tin doanh nghiệp giữ nguyên. Yêu cầu và giấy tờ vẫn được lưu trong lịch sử."
          confirmLabel="Hủy yêu cầu"
          confirmVariant="danger"
          busy={busy}
          onCancel={() => setConfirmCancel(false)}
          onConfirm={() =>
            void mutate(`${path}/cancel`, { version: version(item) }).then(() =>
              setConfirmCancel(false),
            )
          }
        />
        <CaseTimeline history={rows(view.history)} />
      </div>
      <FormDialog
        open={editing}
        title="Sửa yêu cầu thay đổi"
        busy={busy}
        onClose={() => setEditing(false)}
      >
        <ChangeRequestForm
          company={company}
          initial={item}
          busy={busy}
          onSave={async (values) => {
            await mutate(
              `${base}/change-requests/${caseId}`,
              { ...values, version: version(item) },
              'PUT',
            );
            setEditing(false);
          }}
        />
      </FormDialog>
    </RecordPanel>
  );
}

export function ProposalTable({
  proposals,
  item,
  current,
}: {
  proposals: readonly (typeof verifiedFields)[number][];
  item: Row;
  current: Row;
}) {
  if (proposals.length === 0) return null;
  const show = (key: string, value: string) =>
    key === 'foundedDate' ? formatDay(value) : value || 'Không có';
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-body">
        <thead className="text-caption text-fg-secondary">
          <tr>
            <th className="py-2 pr-4 font-medium">Thông tin</th>
            <th className="py-2 pr-4 font-medium">Hiện tại</th>
            <th className="py-2 font-medium">Đề nghị</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {proposals.map((f) => (
            <tr key={f.key}>
              <td className="py-2 pr-4 font-medium">{f.label}</td>
              <td className="py-2 pr-4 text-fg-secondary">{show(f.key, text(current, f.key))}</td>
              <td className="py-2 font-semibold">{show(f.key, text(item, f.proposed))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CaseTimeline({ history }: { history: Row[] }) {
  if (history.length === 0) return null;
  return (
    <div>
      <p className="mb-2 font-semibold">Diễn biến</p>
      <ol className="space-y-2 border-l border-border pl-4">
        {history.map((entry) => (
          <li key={text(entry, 'historyId')} className="text-body">
            <span className="font-medium">
              {statusLabels[text(entry, 'toStatus') as VerificationStatus]}
            </span>
            <span className="text-caption text-fg-secondary"> · {formatDate(entry.changedAt)}</span>
            {text(entry, 'reason') ? (
              <p className="whitespace-pre-wrap text-caption text-fg-secondary">
                {text(entry, 'reason')}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ProfileChangeList({ path }: { path: string }) {
  const resource = useResource<Row[]>(path);
  const items = list(resource.data);
  const show = (field: string, value: string) =>
    field === 'FOUNDED_DATE' && value ? formatDay(value) : value || '—';
  return (
    <>
      <ResourceFeedback {...resource} />
      {items.length === 0 && !resource.loading ? (
        <p className="text-body text-fg-secondary">Chưa có thay đổi nào được ghi nhận.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((change) => (
            <li key={text(change, 'changeId')} className="py-3 text-body">
              <p className="font-medium">
                {historyFieldLabels[text(change, 'field')] ?? text(change, 'field')}
                <span className="text-caption font-normal text-fg-secondary">
                  {' '}
                  · {formatDate(change.changedAt)} ·{' '}
                  {text(change, 'source') === 'CASE_APPROVED'
                    ? 'Đã được nền tảng duyệt'
                    : 'Doanh nghiệp tự cập nhật'}
                </span>
              </p>
              {text(change, 'field') === 'DESCRIPTION' ? (
                <p className="text-caption text-fg-secondary">
                  Nội dung giới thiệu đã được cập nhật.
                </p>
              ) : (
                <p className="text-caption text-fg-secondary">
                  {show(text(change, 'field'), text(change, 'oldValue'))} →{' '}
                  {show(text(change, 'field'), text(change, 'newValue'))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** "Xác minh & thay đổi" section of the owner's company page. */
export function OwnerVerificationSection({
  companyId,
  company,
  resource,
}: {
  companyId: string;
  company: Row;
  resource: ReturnType<typeof useVerificationCases>;
}) {
  const base = `${COMPANY_API}/companies/${companyId}`;
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null,
  );
  const documentTypes = useResource<DocumentTypeOption[]>(
    creating ? `${base}/change-requests/document-types` : null,
  );

  async function createRequest(values: Row, files: PendingFile[], send: boolean) {
    setSending(true);
    setOutcome(null);
    let caseId = '';
    try {
      const created = await apiRequest<Row>(`${base}/change-requests`, {
        method: 'POST',
        body: values,
        authenticated: true,
      });
      caseId = text(caseOf(created), 'caseId');
      let current = version(caseOf(created));
      const path = `${base}/verification-cases/${caseId}`;
      for (const item of files) {
        const form = new FormData();
        form.set('version', String(current));
        form.set('documentType', item.type);
        form.set('file', item.file);
        await apiRequest(`${path}/documents/upload`, {
          method: 'POST',
          body: form,
          authenticated: true,
          replayOnUnauthorized: false,
        });
        // Each upload advances the request's version; read it back before the next step.
        current = version(caseOf(await apiRequest<Row>(path, { authenticated: true })));
      }
      if (send) {
        await apiRequest(`${path}/submit`, {
          method: 'POST',
          body: { version: current },
          authenticated: true,
        });
      }
      setCreating(false);
      setOutcome({
        tone: 'success',
        message: send
          ? 'Đã gửi yêu cầu. Quản trị nền tảng sẽ xem xét và phản hồi tại đây.'
          : 'Đã lưu nháp. Yêu cầu chỉ được xem xét sau khi bạn bấm “Gửi duyệt”.',
      });
    } catch (cause) {
      const message = verificationFailureMessage(normalizeError(cause).code);
      if (caseId) {
        // The request exists as a draft; the owner finishes it from its card.
        setCreating(false);
        setOutcome({
          tone: 'danger',
          message: `Yêu cầu đã được lưu nháp nhưng chưa gửi được: ${message} Kiểm tra lại bên dưới rồi bấm “Gửi duyệt”.`,
        });
      } else {
        setOutcome({ tone: 'danger', message });
      }
    } finally {
      setSending(false);
      resource.reload();
    }
  }
  const cases = list(resource.data);
  const open = cases.filter((view) => isOpen(text(caseOf(view), 'status')));
  const closed = cases.filter((view) => !isOpen(text(caseOf(view), 'status')));
  const hasOpenChange = open.some((view) => text(caseOf(view), 'kind') === 'CHANGE_REQUEST');
  const active = text(company, 'status') === 'ACTIVE';
  const mutate = async (
    target: string,
    body: unknown,
    method: 'POST' | 'PUT' | 'DELETE' = 'POST',
  ) => {
    const result = await resource.mutate(target, body, method);
    return result;
  };
  return (
    <div className="space-y-6">
      <ResourceFeedback {...resource} message={verificationFailureMessage(resource.error?.code)} />
      {outcome && !creating ? <Alert tone={outcome.tone}>{outcome.message}</Alert> : null}
      <RecordPanel title="Thay đổi thông tin đã xác minh">
        <p className="text-body text-fg-secondary">
          Tên pháp lý, mã số thuế, tên hiển thị, thông tin liên hệ và ngày thành lập chỉ thay đổi
          sau khi quản trị nền tảng duyệt. Mỗi doanh nghiệp có tối đa một yêu cầu đang xử lý.
        </p>
        <Button
          className="mt-4"
          disabled={!resource.writable || hasOpenChange || !active}
          onClick={() => setCreating(true)}
        >
          Yêu cầu thay đổi thông tin
        </Button>
        {!active ? (
          <p className="mt-2 text-caption text-fg-secondary">
            Doanh nghiệp đang bị đình chỉ nên chưa thể gửi yêu cầu thay đổi.
          </p>
        ) : null}
      </RecordPanel>
      {open.map((view) => (
        <OwnerCaseCard
          key={text(caseOf(view), 'caseId')}
          view={view}
          company={company}
          base={base}
          busy={resource.busy || !resource.writable}
          mutate={mutate}
          reload={resource.reload}
        />
      ))}
      {closed.length ? (
        <RecordPanel title="Hồ sơ đã đóng">
          <ul className="divide-y divide-border">
            {closed.map((view) => {
              const item = caseOf(view);
              const status = text(item, 'status') as VerificationStatus;
              return (
                <li key={text(item, 'caseId')} className="py-3">
                  <p className="flex flex-wrap items-center gap-3 font-medium">
                    {kindLabels[text(item, 'kind') as VerificationKind]}
                    <StatusBadge label={statusLabels[status]} tone={statusTones[status]} />
                    <span className="text-caption font-normal text-fg-secondary">
                      {formatDate(item.updatedAt)}
                    </span>
                  </p>
                  {text(item, 'decisionReason') ? (
                    <p className="mt-1 text-caption text-fg-secondary">
                      {text(item, 'decisionReason')}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </RecordPanel>
      ) : null}
      <RecordPanel title="Lịch sử thay đổi hồ sơ">
        <ProfileChangeList path={`${base}/profile-changes`} />
      </RecordPanel>
      <FormDialog
        open={creating}
        title="Yêu cầu thay đổi thông tin"
        size="xl"
        busy={sending}
        dismissOnBackdrop={false}
        onClose={() => setCreating(false)}
      >
        <ChangeRequestForm
          company={company}
          busy={sending}
          documentTypes={Array.isArray(documentTypes.data) ? documentTypes.data : []}
          onSave={createRequest}
        />
        {outcome?.tone === 'danger' ? <Alert tone="danger">{outcome.message}</Alert> : null}
      </FormDialog>
    </div>
  );
}
