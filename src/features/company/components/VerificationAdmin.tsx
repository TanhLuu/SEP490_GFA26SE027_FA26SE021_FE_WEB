import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  CheckboxField,
  EmptyBlock,
  FormDialog,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { COMPANY_API } from '../model/companyContracts';
import { DOCUMENT_TYPES_ADMIN, type RegistrationDocumentType } from '../model/documentTypes';
import {
  formatDate,
  isOpen,
  list,
  kindLabels,
  severityLabels,
  statusLabels,
  statusTones,
  verificationFailureMessage,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';
import { DocumentViewButton } from './DocumentPreview';
import { CaseTimeline, ProfileChangeList, ProposalTable } from './VerificationOwner';

const ADMIN = `${COMPANY_API}/admin/verification-cases`;
type Decision = 'approve' | 'reject' | 'withdraw' | 'request-more-info';

function CaseBadges({ item, overdue }: { item: Row; overdue?: boolean }) {
  const status = text(item, 'status') as VerificationStatus;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <StatusBadge label={statusLabels[status]} tone={statusTones[status]} />
      {overdue ? <StatusBadge label="Quá hạn" tone="danger" /> : null}
      {text(item, 'severity') === 'SUSPEND' ? (
        <StatusBadge label="Đình chỉ khi xác minh" tone="warning" />
      ) : null}
    </span>
  );
}

function decidedMessage(decision: Decision, kind: VerificationKind, company: string) {
  const name = company ? ` của ${company}` : '';
  if (decision === 'approve')
    return kind === 'CHANGE_REQUEST'
      ? `Đã duyệt yêu cầu${name}. Thông tin mới đã được áp dụng.`
      : `Đã chấp nhận hồ sơ xác minh lại${name}.`;
  if (decision === 'reject') return `Đã từ chối hồ sơ${name}. Doanh nghiệp sẽ nhận được thông báo.`;
  if (decision === 'withdraw') return `Đã rút yêu cầu xác minh lại${name}.`;
  return `Đã trả hồ sơ${name} về để doanh nghiệp bổ sung.`;
}

const awaitsDecision = (item: Row) =>
  text(item, 'status') === 'SUBMITTED' || text(item, 'status') === 'UNDER_REVIEW';

/** What a case asks the platform to decide: the fields a company wants to change, or a reverification. */
function CaseSubject({ item }: { item: Row }) {
  const kind = text(item, 'kind') as VerificationKind;
  const fields = Array.isArray(item.proposedFields) ? (item.proposedFields as string[]) : [];
  const labels = verifiedFields.filter((f) => fields.includes(f.key)).map((f) => f.label);
  return (
    <span className="block">
      <span className="block font-medium">{kindLabels[kind]}</span>
      {kind === 'CHANGE_REQUEST' && labels.length > 0 ? (
        <span className="block text-caption text-fg-secondary">Đổi: {labels.join(', ')}</span>
      ) : kind === 'REVERIFICATION' && item.dueAt ? (
        <span className="block text-caption text-fg-secondary">
          Hạn nộp {formatDate(item.dueAt)}
        </span>
      ) : null}
    </span>
  );
}

/** Platform queue of verification cases (those waiting for a decision by default). */
export function VerificationQueue() {
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState('');
  // Default: only what waits for a platform decision; drafts still being prepared stay out of the way.
  const [status, setStatus] = useState('REVIEW');
  const [overdue, setOverdue] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const selected = params.get('case');
  const resource = useResource<Row>(ADMIN, {
    kind: kind || undefined,
    status: status && status !== 'REVIEW' ? status : undefined,
    review: status === 'REVIEW' ? 'true' : undefined,
    overdue: overdue ? 'true' : undefined,
    search: search.trim() || undefined,
    page,
    pageSize: 20,
  });
  const items = list(resource.data?.items);
  const [notice, setNotice] = useState('');
  const open = (caseId: string | null) =>
    setParams(caseId ? { tab: 'verification', case: caseId } : { tab: 'verification' });
  return (
    <div className="sa-filter-results space-y-5">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <div className="sa-filter-section grid gap-4 rounded-xl border border-border bg-surface p-4 md:grid-cols-4">
        <SelectField
          label="Loại hồ sơ"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'Tất cả' },
            ...Object.entries(kindLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        <SelectField
          label="Trạng thái"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          options={[
            { value: 'REVIEW', label: 'Cần bạn duyệt' },
            { value: '', label: 'Tất cả đang mở' },
            ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        <TextField
          label="Tìm doanh nghiệp"
          placeholder="Tên hoặc mã số thuế đầy đủ"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <div className="flex items-end pb-2">
          <CheckboxField
            label="Chỉ hồ sơ quá hạn"
            checked={overdue}
            onChange={(value) => {
              setOverdue(value);
              setPage(1);
            }}
          />
        </div>
      </div>
      <ResourceFeedback {...resource} message={verificationFailureMessage(resource.error?.code)} />
      {items.length === 0 && !resource.loading ? (
        <EmptyBlock
          title={status === 'REVIEW' ? 'Không có hồ sơ nào chờ duyệt' : 'Không có hồ sơ phù hợp'}
          description={
            status === 'REVIEW'
              ? 'Khi doanh nghiệp gửi yêu cầu thay đổi thông tin hoặc nộp hồ sơ xác minh lại, hồ sơ sẽ xuất hiện ở đây.'
              : 'Hồ sơ mới sẽ xuất hiện khi doanh nghiệp gửi yêu cầu hoặc khi bạn yêu cầu xác minh lại.'
          }
        />
      ) : (
        <div className="sa-results-section overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-body">
            <thead className="bg-page text-caption text-fg-secondary">
              <tr>
                <th className="px-4 py-3 font-medium">Doanh nghiệp</th>
                <th className="px-4 py-3 font-medium">Nội dung cần duyệt</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3 font-medium">Gửi lúc</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={text(item, 'caseId')}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{text(item, 'companyDisplayName')}</p>
                    <p className="text-caption text-fg-secondary">
                      {text(item, 'companyLegalName')}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <CaseSubject item={item} />
                  </td>
                  <td className="px-4 py-3">
                    <CaseBadges item={item} overdue={item.overdue === true} />
                  </td>
                  <td className="px-4 py-3">{formatDate(item.submittedAt ?? item.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant={awaitsDecision(item) ? 'primary' : 'outline'}
                      onClick={() => open(text(item, 'caseId'))}
                    >
                      {awaitsDecision(item) ? 'Xem & duyệt' : 'Xem'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PageControls
        page={page}
        pageSize={20}
        total={Number(resource.data?.total ?? 0)}
        displayedCount={items.length}
        onPage={setPage}
      />
      {selected ? (
        <FormDialog open title="Xem xét hồ sơ xác minh" size="xl" onClose={() => open(null)}>
          <VerificationCaseReview
            key={selected}
            caseId={selected}
            onChanged={resource.reload}
            onDecided={(message) => {
              setNotice(message);
              open(null);
            }}
          />
        </FormDialog>
      ) : null}
    </div>
  );
}

/** One case for the platform: old → new, documents, timeline and decisions. */
export function VerificationCaseReview({
  caseId,
  onChanged,
  onDecided,
}: {
  caseId: string;
  onChanged?: () => void;
  /** Called after a successful decision with a message for the list; the host closes the case. */
  onDecided?: (message: string) => void;
}) {
  const resource = useResource<Row>(`${ADMIN}/${caseId}`);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [failure, setFailure] = useState('');
  const view = resource.data;
  const item = row(view?.case ?? {});
  const current = row(view?.current ?? {});
  const status = text(item, 'status') as VerificationStatus;
  const kind = text(item, 'kind') as VerificationKind;
  const busy = resource.busy || !resource.writable;
  async function act(target: string, body: Row) {
    const result = await resource.mutate(`${ADMIN}/${caseId}/${target}`, {
      ...body,
      version: version(item),
    });
    if (result.status === 'success') {
      setDecision(null);
      setFailure('');
      onChanged?.();
      onDecided?.(decidedMessage(target as Decision, kind, text(current, 'displayName')));
    } else if (result.status === 'error') {
      // Keep the reason next to the form, then reload so the latest state can be decided on again.
      setFailure(verificationFailureMessage(normalizeError(result.error).code));
      resource.reload();
    }
  }
  return (
    <div className="space-y-5">
      <ResourceFeedback {...resource} message={verificationFailureMessage(resource.error?.code)} />
      {view ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-caption text-fg-secondary">{kindLabels[kind]}</p>
              <Link
                className="text-h3 font-semibold text-primary hover:underline"
                to={`/admin/companies/${text(item, 'companyId')}`}
              >
                {text(current, 'displayName')}
              </Link>
              <p className="text-caption text-fg-secondary">
                {text(current, 'legalName')} · MST {text(current, 'taxId')}
              </p>
            </div>
            <CaseBadges item={item} overdue={view.overdue === true} />
          </div>
          <RecordFacts
            value={{
              reason: text(item, 'reason'),
              severity: severityLabels[text(item, 'severity')] ?? '—',
              dueAt: formatDate(item.dueAt),
              submittedAt: formatDate(item.submittedAt),
              decisionReason: text(item, 'decisionReason') || '—',
            }}
            fields={
              kind === 'REVERIFICATION'
                ? {
                    reason: 'Lý do yêu cầu',
                    severity: 'Mức độ',
                    dueAt: 'Hạn nộp',
                    submittedAt: 'Nộp lúc',
                    decisionReason: 'Nội dung gửi doanh nghiệp',
                  }
                : {
                    reason: 'Lý do của doanh nghiệp',
                    submittedAt: 'Nộp lúc',
                    decisionReason: 'Phản hồi gần nhất',
                  }
            }
          />
          {kind === 'CHANGE_REQUEST' ? (
            <ProposalTable
              proposals={verifiedFields.filter((f) => text(item, f.proposed))}
              item={item}
              current={current}
            />
          ) : (
            <div>
              <p className="mb-2 font-semibold">Giấy tờ được yêu cầu</p>
              <ul className="list-disc space-y-1 pl-5 text-body">
                {rows(view.requestedDocuments).map((doc) => (
                  <li key={text(doc, 'code')}>{text(doc, 'name')}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="mb-2 font-semibold">Giấy tờ doanh nghiệp đã nộp</p>
            {rows(view.documents).length === 0 ? (
              <p className="text-body text-fg-secondary">Chưa có giấy tờ.</p>
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border">
                {rows(view.documents).map((doc) => (
                  <li
                    key={text(doc, 'documentId')}
                    className="flex items-center justify-between gap-3 p-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{text(doc, 'fileName')}</span>
                      <span className="text-caption text-fg-secondary">
                        {text(doc, 'documentTypeName')} · {formatDate(doc.uploadedAt)}
                      </span>
                    </span>
                    <DocumentViewButton
                      path={`${ADMIN}/${caseId}/documents/${text(doc, 'documentId')}/view`}
                      name={text(doc, 'fileName')}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <CaseTimeline history={rows(view.history)} />
          {isOpen(status) ? (
            <div className="flex flex-wrap gap-3 border-t border-border pt-4">
              {status !== 'AWAITING_OWNER' ? (
                <>
                  <Button disabled={busy} onClick={() => setDecision('approve')}>
                    Duyệt
                  </Button>
                  <Button
                    variant="warning"
                    disabled={busy}
                    onClick={() => setDecision('request-more-info')}
                  >
                    Yêu cầu bổ sung
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={() => setDecision('reject')}>
                    Từ chối
                  </Button>
                </>
              ) : (
                <Alert tone="info">
                  {kind === 'CHANGE_REQUEST'
                    ? 'Doanh nghiệp chưa gửi yêu cầu này để duyệt (đang soạn hoặc đang bổ sung theo yêu cầu). Nút duyệt sẽ xuất hiện khi doanh nghiệp bấm Gửi duyệt.'
                    : 'Đang chờ doanh nghiệp nộp giấy tờ được yêu cầu.'}
                </Alert>
              )}
              {kind === 'REVERIFICATION' ? (
                <Button variant="ghost" disabled={busy} onClick={() => setDecision('withdraw')}>
                  Rút yêu cầu
                </Button>
              ) : null}
            </div>
          ) : null}
          {decision ? (
            <DecisionForm
              decision={decision}
              kind={kind}
              busy={busy}
              error={failure}
              onCancel={() => {
                setDecision(null);
                setFailure('');
              }}
              onSubmit={(body) => act(decision, body)}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function DecisionForm({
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
  const resource = useResource<RegistrationDocumentType[]>(enabled ? DOCUMENT_TYPES_ADMIN : null);
  return (Array.isArray(resource.data) ? resource.data : []).filter((x) => x.status === 'ACTIVE');
}

function DocumentTypePicker({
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
function ReverificationForm({ companyId, onDone }: { companyId: string; onDone: () => void }) {
  const catalog = useActiveDocumentTypes(true);
  const resource = useResource<Row>(`${COMPANY_API}/admin/companies/${companyId}`);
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
          .mutate(`${COMPANY_API}/admin/companies/${companyId}/reverification`, {
            reason: reason.trim(),
            documentTypes: types,
            dueDays: days,
            severity,
          })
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

/** "Xác minh & lịch sử" tab of the platform's company page. */
export function CompanyVerificationTab({
  companyId,
  verified,
  onDecided,
}: {
  companyId: string;
  verified: boolean;
  /** Called after a decision so the page shows the company's current values. */
  onDecided?: () => void;
}) {
  const resource = useResource<Row>(ADMIN, { companyId, pageSize: 50 });
  const [requesting, setRequesting] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const cases = list(resource.data?.items);
  const openReverification = cases.some(
    (item) => text(item, 'kind') === 'REVERIFICATION' && isOpen(text(item, 'status')),
  );
  return (
    <div className="space-y-6">
      <RecordPanel title="Hồ sơ xác minh">
        {notice ? (
          <div className="mb-4">
            <Alert tone="success">{notice}</Alert>
          </div>
        ) : null}
        <ResourceFeedback {...resource} />
        <Button
          className="mb-4"
          variant="warning"
          disabled={!verified || openReverification}
          onClick={() => setRequesting(true)}
        >
          Yêu cầu xác minh lại
        </Button>
        {openReverification ? (
          <p className="mb-4 text-caption text-fg-secondary">
            Doanh nghiệp đang có một yêu cầu xác minh lại chưa xử lý xong.
          </p>
        ) : null}
        {cases.length === 0 && !resource.loading ? (
          <p className="text-body text-fg-secondary">Chưa có hồ sơ xác minh nào.</p>
        ) : (
          <ul className="divide-y divide-border">
            {cases.map((item) => (
              <li
                key={text(item, 'caseId')}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <span className="space-y-1">
                  <CaseSubject item={item} />
                  <span className="block text-caption text-fg-secondary">
                    Cập nhật {formatDate(item.updatedAt)}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <CaseBadges item={item} overdue={item.overdue === true} />
                  <Button
                    variant={awaitsDecision(item) ? 'primary' : 'outline'}
                    onClick={() => setSelected(text(item, 'caseId'))}
                  >
                    {awaitsDecision(item) ? 'Xem & duyệt' : 'Xem'}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </RecordPanel>
      <RecordPanel title="Lịch sử thay đổi hồ sơ">
        <ProfileChangeList path={`${COMPANY_API}/admin/companies/${companyId}/profile-changes`} />
      </RecordPanel>
      <FormDialog
        open={requesting}
        title="Yêu cầu xác minh lại"
        size="xl"
        onClose={() => setRequesting(false)}
      >
        <ReverificationForm
          companyId={companyId}
          onDone={() => {
            setRequesting(false);
            resource.reload();
          }}
        />
      </FormDialog>
      {selected ? (
        <FormDialog open title="Xem xét hồ sơ xác minh" size="xl" onClose={() => setSelected(null)}>
          <VerificationCaseReview
            key={selected}
            caseId={selected}
            onChanged={resource.reload}
            onDecided={(message) => {
              setNotice(message);
              setSelected(null);
              onDecided?.();
            }}
          />
        </FormDialog>
      ) : null}
    </div>
  );
}
