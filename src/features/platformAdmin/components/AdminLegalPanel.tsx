import { useCallback, useState } from 'react';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { ConsequenceAlert } from '@/shared/ui/ConsequenceAlert';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  DocumentGroupPicker,
  ErrorBlock,
  LoadingBlock,
  ReviewWait,
  StatusBadge,
  TextAreaField,
  Timeline,
} from '@/shared/ui';
import {
  documentRequestStatus,
  documentRequestTerms,
  formatDeadline,
} from '@/shared/utils/documentRequest';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';
import { TaxRegistryCheck } from '@/features/company';
import {
  legalApi,
  isOpenLegal,
  legalBadge,
  legalDates,
  legalTitle,
  legalStepTitle,
  type LegalVerificationView,
  platformErrorMessage,
  useResourceAction,
  ActionFeedbackAlert,
  SubmittedDocumentsTable,
} from '@/features/platform';

type Decision = 'approve' | 'reject' | 'request-more-info' | 'cancel';

/** Left-column entry for every file the association has sent. */
const DOCUMENTS = 'documents';

const DECISIONS: Record<
  Decision,
  { title: string; label: string; reasonRequired: boolean; danger: boolean }
> = {
  approve: { title: 'Duyệt hồ sơ pháp lý?', label: 'Duyệt', reasonRequired: false, danger: false },
  reject: { title: 'Từ chối hồ sơ pháp lý?', label: 'Từ chối', reasonRequired: true, danger: true },
  'request-more-info': {
    title: 'Yêu cầu hiệp hội bổ sung?',
    label: 'Yêu cầu bổ sung',
    reasonRequired: true,
    danger: false,
  },
  cancel: {
    title: 'Hủy yêu cầu xác minh lại?',
    label: 'Hủy yêu cầu',
    reasonRequired: true,
    danger: true,
  },
};

function CaseDocuments({ tenantId, view }: { tenantId: string; view: LegalVerificationView }) {
  if (view.documents.length === 0)
    return <p className="text-body text-fg-secondary">Hiệp hội chưa tải tệp nào.</p>;
  return (
    <ul className="divide-y divide-border rounded-[10px] border border-border">
      {view.documents.map((doc) => (
        <li key={doc.documentId} className="flex flex-wrap items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {doc.documentTypeName}
              {doc.required ? ' · bắt buộc' : ''}
            </p>
            <p className="truncate text-caption text-fg-secondary">
              {doc.fileName} · {formatDateTime(doc.uploadedAt)}
              {doc.submitted ? '' : ' · chưa gửi'}
              {doc.removedAt ? ' · Đã gỡ khỏi hồ sơ hiện tại' : ''}
            </p>
          </div>
          <FilePreviewButton
            compact
            load={(signal, page) =>
              legalApi.viewDocument({ kind: 'admin', tenantId }, doc.documentId, signal, page)
            }
            name={doc.fileName}
          />
        </li>
      ))}
    </ul>
  );
}

/** Super Admin: the association's legal dossier, decisions and reverification requests. */
export function AdminLegalPanel({
  tenantId,
  initialCase,
  onChanged,
}: {
  tenantId: string;
  /** Review round to open first (from the legal queue); otherwise the newest. */
  initialCase?: string | null;
  onChanged?: () => void;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => legalApi.get({ kind: 'admin', tenantId }, signal),
    [tenantId],
  );
  const legal = useAsyncResource(loader);
  const reload = () => {
    legal.reload();
    onChanged?.();
  };
  const action = useResourceAction(reload);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState('');
  const [reverifying, setReverifying] = useState(false);
  const [types, setTypes] = useState<string[]>([]);
  const [requestReason, setRequestReason] = useState('');
  const [invalid, setInvalid] = useState('');
  // The review round shown on the right; null follows the newest round.
  const [selected, setSelected] = useState<string | null>(initialCase ?? null);

  if (legal.status === 'error' && !legal.data)
    return (
      <ErrorBlock
        error={legal.error}
        message={platformErrorMessage(legal.error)}
        onRetry={legal.reload}
      />
    );
  if (!legal.data) return <LoadingBlock label="Đang tải hồ sơ pháp lý…" />;
  const view = legal.data;
  const current = view.current;
  const mandatory = view.checklist.some((item) => item.required && types.includes(item.code));
  const selfSubmitted = current?.selfSubmitted === true;
  const consequence = decision
    ? current?.consequences?.[decision === 'request-more-info' ? 'requestMoreInfo' : decision]
    : null;
  const status = current?.verification.status;
  const open = status ? isOpenLegal(status) : false;
  const canSuspend =
    current?.verification.kind === 'REVERIFICATION' &&
    current.verification.severity === 'SUSPEND' &&
    current.overdue &&
    !current.verification.suspendedByCase &&
    view.tenantStatus === 'ACTIVE';

  function choose(next: Decision) {
    action.setFeedback(null);
    setInvalid('');
    setDecision(next);
  }

  async function decide() {
    if (!decision || !current || !consequence) return;
    const rule = DECISIONS[decision];
    if (rule.reasonRequired && reason.trim().length < 5) {
      setInvalid('Nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.');
      return;
    }
    const done = await action.execute(
      () =>
        legalApi.decide(
          current.verification.verificationId,
          decision,
          current.verification.version,
          reason,
          consequence.code,
        ),
      { success: `Đã ${rule.label.toLowerCase()} hồ sơ pháp lý.` },
    );
    if (done !== undefined) {
      setDecision(null);
      setReason('');
    }
  }

  async function reverify() {
    if (types.length < 1 || types.length > 10) return setInvalid('Chọn từ 1 đến 10 loại giấy tờ.');
    if (requestReason.trim().length < 5) return setInvalid('Nhập lý do ít nhất 5 ký tự.');
    const done = await action.execute(
      () => legalApi.reverify(tenantId, { documentTypes: types, reason: requestReason.trim() }),
      { success: 'Đã gửi yêu cầu xác minh lại cho hiệp hội.' },
    );
    if (done !== undefined) {
      setReverifying(false);
      setTypes([]);
      setRequestReason('');
    }
  }

  // Every review round (first verification and each reverification), newest first.
  const cases = [...(current ? [current] : []), ...view.previous].sort(
    (x, y) => Date.parse(y.verification.createdAt) - Date.parse(x.verification.createdAt),
  );
  const shownId =
    selected === DOCUMENTS || cases.some((item) => item.verification.verificationId === selected)
      ? selected
      : (cases[0]?.verification.verificationId ?? DOCUMENTS);
  const shown = cases.find((item) => item.verification.verificationId === shownId) ?? null;
  const progress = shown ? documentRequestStatus(legalDates(shown.verification)) : null;
  const isCurrent = !!shown && shown === current;
  const roundDate = (item: LegalVerificationView) =>
    formatDateTime(
      item.verification.decidedAt ?? item.verification.submittedAt ?? item.verification.createdAt,
    );

  // Decisions belong to the open round only and stay in its heading.
  const caseActions =
    shown && isCurrent && status ? (
      <>
        {status === 'SUBMITTED' ? (
          <>
            <Button
              variant="outline"
              disabled={action.pending}
              onClick={() => choose('request-more-info')}
            >
              Yêu cầu bổ sung
            </Button>
            <Button
              variant="outline"
              className="border-danger/40 text-danger hover:bg-danger/10 hover:text-danger"
              disabled={action.pending}
              onClick={() => choose('reject')}
            >
              Từ chối
            </Button>
            <Button disabled={action.pending} onClick={() => choose('approve')}>
              Duyệt hồ sơ
            </Button>
          </>
        ) : null}
        {shown.verification.kind === 'REVERIFICATION' && open && !selfSubmitted ? (
          <Button variant="outline" disabled={action.pending} onClick={() => choose('cancel')}>
            Hủy yêu cầu
          </Button>
        ) : null}
        {canSuspend ? (
          <Button
            variant="outline"
            className="border-danger/40 text-danger hover:bg-danger/10 hover:text-danger"
            disabled={action.pending}
            onClick={() =>
              void action.execute(
                () =>
                  legalApi.suspend(shown.verification.verificationId, shown.verification.version),
                { success: 'Đã tạm đình chỉ hiệp hội do quá hạn bổ sung hồ sơ.' },
              )
            }
          >
            Tạm đình chỉ do quá hạn
          </Button>
        ) : null}
      </>
    ) : null;

  const navItem = (active: boolean) =>
    `flex w-full items-start gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors ${
      active ? 'bg-primary-subtle' : 'hover:bg-subtle'
    }`;

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <ActionFeedbackAlert feedback={action.feedback} />
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[20rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <ScrollPanel
          title="Các lần xét duyệt"
          description={
            view.verifiedAt ? (
              <span className="text-success">
                ✓ Đã xác minh pháp lý {formatDate(view.verifiedAt)}
              </span>
            ) : (
              <span className="text-warning">Chưa xác minh pháp lý</span>
            )
          }
          bodyClassName="p-2"
          pinned={
            <button
              type="button"
              aria-current={shownId === DOCUMENTS ? 'true' : undefined}
              onClick={() => setSelected(DOCUMENTS)}
              className={`${navItem(shownId === DOCUMENTS)}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-fg">Tất cả giấy tờ đã nộp</span>
                <span className="block text-xs text-fg-secondary">
                  Hồ sơ pháp lý và yêu cầu thay đổi
                </span>
              </span>
              <span className="rounded-full bg-subtle px-2 text-xs leading-5 font-semibold text-fg-secondary">
                {view.submittedDocuments.length}
              </span>
            </button>
          }
          actions={
            !open ? (
              <Button
                variant="outline"
                disabled={action.pending}
                onClick={() => {
                  setInvalid('');
                  setReverifying(true);
                }}
              >
                Yêu cầu xác minh lại
              </Button>
            ) : null
          }
        >
          <nav aria-label="Các lần xét duyệt hồ sơ pháp lý" className="flex flex-col gap-1">
            {cases.length === 0 ? (
              <p className="px-3 py-2 text-sm text-fg-secondary">
                Hiệp hội chưa bắt đầu nộp hồ sơ pháp lý.
              </p>
            ) : null}
            {cases.map((item) => {
              const id = item.verification.verificationId;
              const active = id === shownId;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setSelected(id)}
                  className={navItem(active)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-fg">
                      {legalTitle(item.verification.kind, item.selfSubmitted)}
                      {item === current && open ? (
                        <span className="ml-1.5 text-xs font-medium text-primary">· Đang mở</span>
                      ) : null}
                    </span>
                    <span className="block text-xs text-fg-secondary tabular-nums">
                      {roundDate(item)} · {item.documents.length} tệp
                    </span>
                  </span>
                  <StatusBadge {...legalBadge(item.verification)} />
                </button>
              );
            })}
          </nav>
        </ScrollPanel>

        {shown ? (
          <ScrollPanel
            title={legalTitle(shown.verification.kind, shown.selfSubmitted)}
            description={
              shown.verification.submittedAt
                ? `Gửi lúc ${formatDateTime(shown.verification.submittedAt)}`
                : 'Hiệp hội chưa gửi hồ sơ.'
            }
            actions={
              <>
                {shown.verification.status === 'SUBMITTED' ? (
                  <ReviewWait submittedAt={shown.verification.submittedAt} />
                ) : null}
                <StatusBadge {...legalBadge(shown.verification)} />
                {caseActions}
              </>
            }
          >
            <div className="flex flex-col gap-5">
              {shown.verification.kind === 'INITIAL' ? (
                view.taxId ? (
                  // The association declared its own tax ID with this dossier; compare it before approving.
                  <TaxRegistryCheck
                    key={view.taxId}
                    taxId={view.taxId}
                    legalName={view.tenantName}
                  />
                ) : (
                  <p className="text-sm text-fg-secondary">Hiệp hội chưa khai mã số thuế.</p>
                )
              ) : null}
              {shown.verification.kind === 'REVERIFICATION' ? (
                <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  <div className="border-0! py-0! sm:col-span-2">
                    <dt className="text-[12.5px] text-fg-secondary">
                      {shown.selfSubmitted ? 'Nội dung' : 'Lý do yêu cầu'}
                    </dt>
                    <dd className="text-sm text-fg">{shown.verification.reason ?? '—'}</dd>
                  </div>
                  <div className="border-0! py-0!">
                    <dt className="text-[12.5px] text-fg-secondary">Tình trạng</dt>
                    <dd
                      className={`text-sm ${progress?.late ? 'font-semibold text-danger' : 'text-fg'}`}
                    >
                      {progress?.text ?? '—'}
                    </dd>
                  </div>
                  <div className="border-0! py-0!">
                    <dt className="text-[12.5px] text-fg-secondary">Nhóm giấy tờ</dt>
                    <dd className="text-sm text-fg">
                      {shown.verification.severity === 'SUSPEND'
                        ? 'Giấy tờ bắt buộc'
                        : 'Giấy tờ không bắt buộc'}
                    </dd>
                  </div>
                </dl>
              ) : null}
              {shown.verification.decisionReason ? (
                <Alert
                  tone={shown.verification.status === 'APPROVED' ? 'success' : 'warning'}
                  title="Kết quả xét duyệt"
                >
                  {shown.verification.decisionReason}
                </Alert>
              ) : null}
              <section aria-label="Giấy tờ của lần này" className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold! text-fg">
                  Giấy tờ ({shown.documents.length})
                </h3>
                <CaseDocuments tenantId={tenantId} view={shown} />
              </section>
              {shown.history.length > 0 ? (
                <section aria-label="Diễn biến" className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold! text-fg">Diễn biến</h3>
                  {shown.verification.dueAt ? (
                    <p className="text-caption text-fg-secondary">
                      Hạn nộp của yêu cầu: {formatDeadline(shown.verification.dueAt)}
                    </p>
                  ) : null}
                  <Timeline
                    label="Diễn biến hồ sơ"
                    entries={[...shown.history].reverse().map((entry, index) => ({
                      id: `${entry.changedAt}-${index}`,
                      title: legalStepTitle(entry),
                      meta: formatDateTime(entry.changedAt),
                      description: entry.reason ?? undefined,
                    }))}
                  />
                </section>
              ) : null}
            </div>
          </ScrollPanel>
        ) : (
          <ScrollPanel
            title="Tất cả giấy tờ đã nộp"
            description={`${view.submittedDocuments.length} tệp từ hồ sơ pháp lý và yêu cầu thay đổi`}
            bodyClassName="p-0"
          >
            {view.submittedDocuments.length === 0 ? (
              <p className="px-5 py-4 text-sm text-fg-secondary">Hiệp hội chưa nộp giấy tờ nào.</p>
            ) : (
              <SubmittedDocumentsTable
                view={view}
                scope={{ kind: 'admin', tenantId }}
                variant="list"
              />
            )}
          </ScrollPanel>
        )}
      </div>
      <ConfirmDialog
        open={decision !== null}
        title={decision ? DECISIONS[decision].title : ''}
        description={decision === 'approve' ? undefined : 'Lý do được gửi cho hiệp hội.'}
        confirmLabel={decision ? DECISIONS[decision].label : ''}
        confirmVariant={decision && DECISIONS[decision].danger ? 'danger' : 'primary'}
        busy={action.pending}
        confirmDisabled={!consequence || legal.status === 'loading'}
        onCancel={() => {
          setDecision(null);
          setInvalid('');
        }}
        onConfirm={() => void decide()}
      >
        {invalid ? <Alert tone="danger">{invalid}</Alert> : null}
        {/* A refused decision keeps the dialog open: the answer is read here, next to the new consequence. */}
        {action.feedback && action.feedback.tone !== 'success' ? (
          <Alert tone={action.feedback.tone}>{action.feedback.message}</Alert>
        ) : null}
        <ConsequenceAlert
          owner="Hiệp hội"
          consequence={consequence}
          selfSubmitted={selfSubmitted}
          loading={legal.status === 'loading'}
          onRetry={legal.reload}
        />
        <TextAreaField
          label={
            decision && DECISIONS[decision].reasonRequired ? 'Lý do' : 'Ghi chú (không bắt buộc)'
          }
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={reverifying}
        title="Yêu cầu hiệp hội xác minh lại"
        description="Hiệp hội nhận thông báo và nộp lại các loại giấy tờ được chọn trước hạn."
        confirmLabel="Gửi yêu cầu"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setReverifying(false)}
        onConfirm={() => void reverify()}
      >
        {invalid ? <Alert tone="danger">{invalid}</Alert> : null}
        <div className="flex flex-col gap-3">
          <p className="text-body font-medium">Giấy tờ cần nộp lại</p>
          {view.checklist.length === 0 ? (
            <Alert tone="warning">Chưa có loại giấy tờ nào hiện cho hiệp hội trong danh mục.</Alert>
          ) : (
            <DocumentGroupPicker
              items={view.checklist.map((item) => ({
                code: item.code,
                name: item.name,
                mandatory: item.required,
              }))}
              value={types}
              onChange={setTypes}
            />
          )}
          {types.length > 0 ? (
            <Alert tone={mandatory ? 'warning' : 'info'}>
              {documentRequestTerms('Hiệp hội', mandatory)}
            </Alert>
          ) : null}
          <TextAreaField
            label="Lý do"
            rows={3}
            maxLength={1000}
            value={requestReason}
            onChange={(event) => setRequestReason(event.target.value)}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
