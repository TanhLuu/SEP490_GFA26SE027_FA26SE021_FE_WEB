import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog, ReviewWait } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { documentRequestStatus } from '@/shared/utils/documentRequest';
import { adminCompanyApi } from '../api/companyApi';

import {
  formatDate,
  isOpen,
  list,
  caseLabel,
  verificationFailureMessage,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';
import { ProfileChangeList } from './ProfileChangeList';
import { CaseTimeline, ProposalTable } from './VerificationProposal';
import { TaxRegistryCheck } from './TaxRegistryCheck';
import { DecisionForm, ReverificationDialog } from './VerificationDecisionForms';
import { CaseBadges, CaseSubject } from './VerificationCaseParts';
import {
  awaitsDecision,
  caseDates,
  decidedMessage,
  type CaseConsequences,
  type Decision,
} from '../model/verificationCase';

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
  const dates = caseDates(item);
  const selfSubmitted = item.selfSubmitted === true;
  const busy = resource.busy || !resource.writable;
  async function act(target: string, body: Row) {
    const result = await resource.mutate((context) =>
      adminCompanyApi.decide(caseId, target, { ...body, version: version(item) }, context),
    );
    if (result.status === 'success') {
      setDecision(null);
      setFailure('');
      onChanged?.();
      onDecided?.(
        decidedMessage(target as Decision, kind, text(current, 'displayName'), selfSubmitted),
      );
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
              <p className="text-caption text-fg-secondary">{caseLabel(item)}</p>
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
            <CaseBadges item={item} />
          </div>
          {awaitsDecision(item) ? <ReviewWait submittedAt={text(item, 'submittedAt')} /> : null}
          <RecordFacts
            value={{
              reason: text(item, 'reason'),
              group: dates.mandatory ? 'Giấy tờ bắt buộc' : 'Giấy tờ không bắt buộc',
              progress: documentRequestStatus(dates)?.text ?? '—',
              submittedAt: formatDate(item.submittedAt),
              decisionReason: text(item, 'decisionReason') || '—',
            }}
            fields={
              kind === 'REVERIFICATION'
                ? {
                    reason: selfSubmitted ? 'Nội dung' : 'Lý do yêu cầu',
                    group: 'Nhóm giấy tờ',
                    progress: 'Tình trạng',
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
            <>
              <ProposalTable
                proposals={verifiedFields.filter((f) => text(item, f.proposed))}
                item={item}
                current={current}
              />
              {text(item, 'proposedTaxId') || text(item, 'proposedLegalName') ? (
                // The identity the company would have after approval is what the authority must hold.
                <TaxRegistryCheck
                  key={text(item, 'proposedTaxId') || text(current, 'taxId')}
                  taxId={text(item, 'proposedTaxId') || text(current, 'taxId')}
                  legalName={text(item, 'proposedLegalName') || text(current, 'legalName')}
                  address={text(item, 'proposedAddress') || text(current, 'address')}
                />
              ) : null}
            </>
          ) : (
            <div>
              <p className="mb-2 font-semibold">
                {selfSubmitted ? 'Giấy tờ doanh nghiệp tự bổ sung' : 'Giấy tờ được yêu cầu'}
              </p>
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
                        {doc.removedAt ? ' · Đã gỡ khỏi hồ sơ hiện tại' : ''}
                      </span>
                    </span>
                    <FilePreviewButton
                      load={(signal, page) =>
                        adminCompanyApi.viewCaseDocument(
                          caseId,
                          text(doc, 'documentId'),
                          signal,
                          page,
                        )
                      }
                      name={text(doc, 'fileName')}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <CaseTimeline history={rows(view.history)} dueAt={text(item, 'dueAt')} />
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
                    : selfSubmitted
                      ? 'Doanh nghiệp đang tự bổ sung giấy tờ và chưa gửi duyệt.'
                      : 'Đang chờ doanh nghiệp nộp giấy tờ được yêu cầu.'}
                </Alert>
              )}
              {kind === 'REVERIFICATION' && !selfSubmitted ? (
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
              consequences={view.consequences as CaseConsequences | null | undefined}
              selfSubmitted={selfSubmitted}
              requested={rows(view.requestedDocuments).map((doc) => text(doc, 'code'))}
              busy={busy}
              loading={resource.loading}
              error={failure}
              onRetry={resource.reload}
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

/**
 * "Hồ sơ & xác minh" tab of the platform's company page: every dossier the company submitted (its
 * registration, then each re-verification) and the changes it made to its own profile.
 */
export function CompanyVerificationTab({
  companyId,
  verified,
  registration,
  onDecided,
}: {
  companyId: string;
  verified: boolean;
  /** The approved registration (status, documents, steps), shown first. */
  registration?: ReactNode;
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
  const openReverification = cases.find(
    (item) => text(item, 'kind') === 'REVERIFICATION' && isOpen(text(item, 'status')),
  );
  return (
    <div className="grid gap-4 lg:h-full lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)]">
      <ScrollPanel
        title="Hồ sơ đã nộp"
        description={
          openReverification
            ? openReverification.selfSubmitted === true
              ? 'Doanh nghiệp đang tự bổ sung giấy tờ, chưa xử lý xong nên chưa tạo được yêu cầu mới'
              : 'Đang có một yêu cầu xác minh lại chưa xử lý xong'
            : 'Hồ sơ đăng ký lên nền tảng và các lần xác minh lại'
        }
        className="lg:h-full"
        bodyClassName="p-0"
        actions={
          <Button
            variant="warning"
            disabled={!verified || openReverification !== undefined}
            onClick={() => setRequesting(true)}
          >
            Yêu cầu xác minh lại
          </Button>
        }
      >
        {notice ? (
          <div className="px-5 pt-4">
            <Alert tone="success">{notice}</Alert>
          </div>
        ) : null}
        <ResourceFeedback {...resource} />
        {/* One row per dossier, newest re-verification last; each opens its details in a dialog. */}
        <ul className="divide-y divide-border border-b border-border">
          {registration ? <li>{registration}</li> : null}
          {cases.map((item) => (
            <li key={text(item, 'caseId')}>
              <button
                type="button"
                onClick={() => setSelected(text(item, 'caseId'))}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3 text-left hover:bg-subtle"
              >
                <span className="min-w-0 space-y-1">
                  <CaseSubject item={item} />
                  <span className="block text-caption text-fg-secondary">
                    Cập nhật {formatDate(item.updatedAt)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <CaseBadges item={item} />
                  {awaitsDecision(item) ? (
                    <span className="text-xs font-semibold text-primary">Cần duyệt</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {cases.length === 0 && !resource.loading ? (
          <p className="px-5 py-3 text-xs text-fg-muted">
            Chưa có lần xác minh lại nào. Bấm “Yêu cầu xác minh lại” khi cần doanh nghiệp nộp lại
            giấy tờ.
          </p>
        ) : null}
      </ScrollPanel>
      <ScrollPanel
        title="Thay đổi thông tin"
        description="Doanh nghiệp tự sửa hoặc được duyệt"
        className="lg:h-full"
      >
        <ProfileChangeList companyId={companyId} />
      </ScrollPanel>
      <ReverificationDialog
        companyId={companyId}
        open={requesting}
        onClose={() => setRequesting(false)}
        onDone={resource.reload}
      />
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
