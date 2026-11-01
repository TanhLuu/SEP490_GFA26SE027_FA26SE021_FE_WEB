import { useCallback, useState } from 'react';
import { DocumentViewButton } from '@/features/company/components/DocumentPreview';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  ErrorBlock,
  LoadingBlock,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  isOpenLegal,
  legalApi,
  legalKind,
  legalStatus,
  type LegalSeverity,
  type LegalVerificationView,
} from '../model/legalVerification';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';
import { LegalStanding, SubmittedDocumentsTable } from './LegalDossierPanel';

type Decision = 'approve' | 'reject' | 'request-more-info' | 'cancel';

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
    <ul className="sa-tenant-document-list divide-y divide-border rounded-md border border-border">
      {view.documents.map((doc) => (
        <li key={doc.documentId} className="flex flex-wrap items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {doc.documentTypeName}
              {doc.required ? ' · bắt buộc' : ''}
            </p>
            <p className="truncate text-caption text-fg-secondary">
              {doc.fileName} · {formatDateTime(doc.uploadedAt)}
              {doc.submitted ? '' : ' · chưa gửi'}
            </p>
          </div>
          <DocumentViewButton
            path={legalApi.documentPath({ kind: 'admin', tenantId }, doc.documentId)}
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
  onChanged,
}: {
  tenantId: string;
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
  const [dueDays, setDueDays] = useState('14');
  const [severity, setSeverity] = useState<LegalSeverity>('NOTICE');
  const [requestReason, setRequestReason] = useState('');
  const [invalid, setInvalid] = useState('');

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
  const status = current?.verification.status;
  const open = status ? isOpenLegal(status) : false;
  const operating = view.tenantStatus === 'ACTIVE' || view.tenantStatus === 'SUSPENDED';
  const canSuspend =
    current?.verification.kind === 'REVERIFICATION' &&
    current.verification.severity === 'SUSPEND' &&
    current.overdue &&
    !current.verification.suspendedByCase &&
    view.tenantStatus === 'ACTIVE';

  async function decide() {
    if (!decision || !current) return;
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
        ),
      { success: `Đã ${rule.label.toLowerCase()} hồ sơ pháp lý.` },
    );
    if (done !== undefined) {
      setDecision(null);
      setReason('');
    }
  }

  async function reverify() {
    const days = Number(dueDays);
    if (types.length < 1 || types.length > 10) return setInvalid('Chọn từ 1 đến 10 loại giấy tờ.');
    if (!Number.isInteger(days) || days < 1 || days > 90)
      return setInvalid('Hạn nộp từ 1 đến 90 ngày.');
    if (requestReason.trim().length < 5) return setInvalid('Nhập lý do ít nhất 5 ký tự.');
    const done = await action.execute(
      () =>
        legalApi.reverify(tenantId, {
          documentTypes: types,
          dueDays: days,
          severity,
          reason: requestReason.trim(),
        }),
      { success: 'Đã gửi yêu cầu xác minh lại cho hiệp hội.' },
    );
    if (done !== undefined) {
      setReverifying(false);
      setTypes([]);
      setRequestReason('');
    }
  }

  return (
    <div className="sa-tenant-legal-panel flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      <LegalStanding view={view} />
      {current && status ? (
        <Panel
          title={legalKind[current.verification.kind]}
          description={
            current.verification.submittedAt
              ? `Gửi lúc ${formatDateTime(current.verification.submittedAt)}`
              : 'Hiệp hội chưa gửi hồ sơ.'
          }
          actions={<StatusBadge {...legalStatus[status]} />}
        >
          {current.verification.kind === 'REVERIFICATION' ? (
            <p className="text-body text-fg-secondary">
              Yêu cầu: {current.verification.reason}
              {current.verification.dueAt
                ? ` · Hạn ${formatDateTime(current.verification.dueAt)}`
                : ''}
              {current.verification.severity === 'SUSPEND'
                ? ' · Tạm đình chỉ khi quá hạn'
                : ' · Chỉ nhắc'}
              {current.overdue ? ' · Đã quá hạn' : ''}
            </p>
          ) : null}
          <CaseDocuments tenantId={tenantId} view={current} />
          <div className="flex flex-wrap justify-end gap-2">
            {status === 'SUBMITTED' ? (
              <>
                <Button
                  variant="outline"
                  disabled={action.pending}
                  onClick={() => setDecision('request-more-info')}
                >
                  Yêu cầu bổ sung
                </Button>
                <Button
                  variant="danger"
                  disabled={action.pending}
                  onClick={() => setDecision('reject')}
                >
                  Từ chối
                </Button>
                <Button disabled={action.pending} onClick={() => setDecision('approve')}>
                  Duyệt hồ sơ
                </Button>
              </>
            ) : null}
            {current.verification.kind === 'REVERIFICATION' && open ? (
              <Button
                variant="outline"
                disabled={action.pending}
                onClick={() => setDecision('cancel')}
              >
                Hủy yêu cầu xác minh lại
              </Button>
            ) : null}
            {canSuspend ? (
              <Button
                variant="danger"
                disabled={action.pending}
                onClick={() =>
                  void action.execute(
                    () =>
                      legalApi.suspend(
                        current.verification.verificationId,
                        current.verification.version,
                      ),
                    { success: 'Đã tạm đình chỉ hiệp hội do quá hạn bổ sung hồ sơ.' },
                  )
                }
              >
                Tạm đình chỉ do quá hạn
              </Button>
            ) : null}
          </div>
          {current.history.length > 0 ? (
            <Timeline
              label="Lịch sử hồ sơ"
              entries={[...current.history].reverse().map((entry, index) => ({
                id: `${entry.changedAt}-${index}`,
                title: legalStatus[entry.toStatus].label,
                meta: formatDateTime(entry.changedAt),
                description: entry.reason ?? undefined,
              }))}
            />
          ) : null}
        </Panel>
      ) : (
        <Panel title="Hồ sơ pháp lý">
          <p className="text-body text-fg-secondary">Hiệp hội chưa bắt đầu nộp hồ sơ pháp lý.</p>
        </Panel>
      )}
      {operating && !open ? (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            onClick={() => {
              setInvalid('');
              setReverifying(true);
            }}
          >
            Yêu cầu xác minh lại
          </Button>
        </div>
      ) : null}
      <Panel title="Giấy tờ hiệp hội đã nộp">
        <SubmittedDocumentsTable view={view} scope={{ kind: 'admin', tenantId }} />
      </Panel>
      {view.previous.length > 0 ? (
        <details className="rounded-lg border border-border p-4">
          <summary className="cursor-pointer font-semibold">
            Hồ sơ trước đây ({view.previous.length})
          </summary>
          <ul className="mt-3 flex flex-col gap-4">
            {view.previous.map((item) => (
              <li key={item.verification.verificationId} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{legalKind[item.verification.kind]}</span>
                  <StatusBadge {...legalStatus[item.verification.status]} />
                  <span className="text-caption text-fg-secondary">
                    {formatDateTime(item.verification.decidedAt ?? item.verification.updatedAt)}
                  </span>
                </div>
                {item.verification.decisionReason ? (
                  <p className="text-caption text-fg-secondary">
                    {item.verification.decisionReason}
                  </p>
                ) : null}
                <CaseDocuments tenantId={tenantId} view={item} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <ConfirmDialog
        open={decision !== null}
        title={decision ? DECISIONS[decision].title : ''}
        description={
          decision === 'approve'
            ? 'Hiệp hội được xác minh pháp lý và có thể chọn gói, thanh toán.'
            : 'Lý do được gửi cho hiệp hội.'
        }
        confirmLabel={decision ? DECISIONS[decision].label : ''}
        confirmVariant={decision && DECISIONS[decision].danger ? 'danger' : 'primary'}
        busy={action.pending}
        onCancel={() => {
          setDecision(null);
          setInvalid('');
        }}
        onConfirm={() => void decide()}
      >
        {invalid ? <Alert tone="danger">{invalid}</Alert> : null}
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
            view.checklist.map((item) => (
              <CheckboxField
                key={item.code}
                label={item.name}
                checked={types.includes(item.code)}
                onChange={(checked) =>
                  setTypes((list) =>
                    checked ? [...list, item.code] : list.filter((code) => code !== item.code),
                  )
                }
              />
            ))
          )}
          <TextField
            label="Hạn nộp (ngày)"
            type="number"
            min={1}
            max={90}
            value={dueDays}
            onChange={(event) => setDueDays(event.target.value)}
          />
          <SelectField
            label="Khi quá hạn"
            value={severity}
            options={[
              { value: 'NOTICE', label: 'Chỉ nhắc hiệp hội' },
              { value: 'SUSPEND', label: 'Cho phép tạm đình chỉ hiệp hội' },
            ]}
            onChange={(event) => setSeverity(event.target.value as LegalSeverity)}
          />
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
