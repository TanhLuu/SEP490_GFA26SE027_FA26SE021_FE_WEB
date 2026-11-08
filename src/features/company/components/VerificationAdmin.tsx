import { useState } from 'react';
import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { adminCompanyApi } from '../api/companyApi';

import {
  formatDate,
  isOpen,
  list,
  kindLabels,
  severityLabels,
  verificationFailureMessage,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';
import { ProfileChangeList } from './VerificationOwner';
import { CaseTimeline, ProposalTable } from './VerificationOwnerCase';
import { DecisionForm, ReverificationForm } from './VerificationDecisionForms';
import { CaseBadges, CaseSubject } from './VerificationCaseParts';
import { awaitsDecision, decidedMessage, type Decision } from '../model/verificationCase';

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
  const resource = useResource<Row>((signal) => adminCompanyApi.case(caseId, signal), [caseId]);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [failure, setFailure] = useState('');
  const view = resource.data;
  const item = row(view?.case ?? {});
  const current = row(view?.current ?? {});
  const status = text(item, 'status') as VerificationStatus;
  const kind = text(item, 'kind') as VerificationKind;
  const busy = resource.busy || !resource.writable;
  async function act(target: string, body: Row) {
    const result = await resource.mutate((context) =>
      adminCompanyApi.decide(caseId, target, { ...body, version: version(item) }, context),
    );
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
                    <FilePreviewButton
                      load={(signal) =>
                        adminCompanyApi.viewCaseDocument(caseId, text(doc, 'documentId'), signal)
                      }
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
  const resource = useResource<Row>(
    (signal) => adminCompanyApi.cases({ companyId, pageSize: 50 }, signal),
    [companyId],
  );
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
        <ProfileChangeList companyId={companyId} admin />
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
