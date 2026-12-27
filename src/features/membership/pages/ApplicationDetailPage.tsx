import { applicationStatus } from '../model/businessMembershipPresentation';
import { NamedRecordFacts as RecordFacts } from '@/features/directory';
import { formatDate } from '@/shared/utils/formatDateTime';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { TenantColorScope } from '@/features/tenant';
import { useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert, ConfirmDialog, DetailHeader, FormDialog, StatusBadge } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { applicationApi } from '../api/membershipApi';
import { priorMembershipNote } from '../model/membershipEndings';

const companyStatus = (value: unknown) =>
  value === 'ACTIVE'
    ? 'Đang hoạt động'
    : value === 'SUSPENDED'
      ? 'Đang đình chỉ'
      : 'Chưa hoạt động';

/** One label/value pair in the status column. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-0! py-0!">
      <dt className="mb-0.5! text-[12.5px] text-fg-muted">{label}</dt>
      <dd className="text-sm font-medium text-fg">{children}</dd>
    </div>
  );
}

/**
 * A join request. The association reviews the company with its approved dossier on the left and the request's state
 * and decision on the right. A draft or a request the company has withdrawn shares no dossier with the association.
 */
export function ApplicationDetailPage() {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const navigate = useNavigate();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const scope = { association: true, scopeId: scopeId ?? '' };
  const resource = useResource<Row>(
    (signal) => applicationApi.get(scope, id, signal),
    [scopeId, id],
  );
  const [rejecting, setRejecting] = useState(false);
  const [approving, setApproving] = useState(false);
  // The address keeps the filters of the list this request was opened from.
  const [searchParams] = useSearchParams();
  const list = new URLSearchParams(searchParams);
  list.set('tab', 'applications');
  const listPath = `/association/memberships?${list.toString()}`;
  const app = resource.data ? row(resource.data.application) : null;
  const company = row(resource.data?.company ?? {});
  const approved = row(resource.data?.approvedBusinessRegistration ?? {});
  const status = app ? text(app, 'status') : '';
  const withdrawn = status === 'WITHDRAWN';
  const expired = status === 'EXPIRED';
  const verified = approved.status === 'APPROVED' && company.status === 'ACTIVE';
  const companyName = text(company, 'displayName') || text(company, 'legalName');
  const prior = resource.data?.priorMembership
    ? priorMembershipNote(row(resource.data.priorMembership))
    : null;
  // No dossier while loading or after withdrawal: the field is then absent.
  const documents = Array.isArray(approved.documents) ? rows(approved.documents) : [];
  const statusBadge = app ? (
    <StatusBadge
      label={applicationStatus[status]?.label ?? 'Đang cập nhật'}
      tone={applicationStatus[status]?.tone ?? 'neutral'}
    />
  ) : null;
  const decide = status === 'SUBMITTED' && app;
  const name = companyName || 'Doanh nghiệp';
  async function decideAs(action: 'approve' | 'reject', input: Row, notice: string) {
    const outcome = await resource.mutate((context) =>
      applicationApi.act(scope, id, action, { ...input, version: version(app ?? {}) }, context),
    );
    setApproving(false);
    if (outcome.status === 'success') void navigate(listPath, { replace: true, state: { notice } });
  }
  return (
    <TenantColorScope tenantId={null}>
      <div className="flex w-full flex-col gap-5">
        <DetailHeader
          back={{ to: listPath, label: 'Hồ sơ gia nhập' }}
          title={companyName || 'Yêu cầu gia nhập hiệp hội'}
          status={statusBadge}
          meta="Yêu cầu gia nhập hiệp hội"
          actions={
            decide ? (
              <>
                <Button
                  variant="danger"
                  disabled={!resource.writable}
                  onClick={() => setRejecting(true)}
                >
                  Từ chối gia nhập
                </Button>
                <Button
                  disabled={!resource.writable || !verified}
                  onClick={() => setApproving(true)}
                >
                  Chấp nhận gia nhập
                </Button>
              </>
            ) : undefined
          }
        />
        <ResourceFeedback {...resource} />
        {app && resource.data ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex min-w-0 flex-col gap-5">
              {withdrawn ? (
                <RecordPanel title="Doanh nghiệp">
                  <RecordFacts
                    value={company}
                    fields={{ legalName: 'Tên pháp lý', displayName: 'Tên hiển thị' }}
                  />
                  <p className="mt-4 text-body text-fg-secondary">
                    Doanh nghiệp đã rút yêu cầu nên hồ sơ, giấy tờ và thông tin liên hệ không còn
                    được chia sẻ với hiệp hội.
                  </p>
                </RecordPanel>
              ) : (
                <>
                  <RecordPanel title="Thông tin doanh nghiệp">
                    <RecordFacts
                      value={{
                        ...company,
                        status: companyStatus(company.status),
                        foundedDate: formatDate(text(company, 'foundedDate')),
                        email: text(company, 'email') || 'Không có',
                        phone: text(company, 'phone') || 'Không có',
                        address: text(company, 'address') || 'Không có',
                      }}
                      fields={{
                        legalName: 'Tên pháp lý',
                        displayName: 'Tên hiển thị',
                        taxId: 'Mã số thuế',
                        foundedDate: 'Ngày thành lập',
                        email: 'Email doanh nghiệp',
                        phone: 'Số điện thoại doanh nghiệp',
                        address: 'Địa chỉ',
                        status: 'Trạng thái',
                      }}
                    />
                    {text(company, 'description') ? (
                      <section aria-label="Giới thiệu" className="mt-4 border-t border-border pt-4">
                        <h3 className="mb-1 text-[12.5px] font-semibold! text-fg-secondary">
                          Giới thiệu
                        </h3>
                        <p className="text-body whitespace-pre-line text-fg">
                          {text(company, 'description')}
                        </p>
                      </section>
                    ) : null}
                  </RecordPanel>
                  <RecordPanel title="Giấy tờ đã được quản trị nền tảng duyệt">
                    {approved.status === 'APPROVED' ? (
                      <div className="flex flex-col gap-3">
                        <p className="text-body text-fg-secondary">
                          Duyệt ngày {formatDate(text(approved, 'reviewedAt'))}. Hiệp hội xem hồ sơ
                          này để quyết định, doanh nghiệp không phải nộp lại.
                        </p>
                        {documents.length ? (
                          <ul className="flex flex-col divide-y divide-border rounded-[12px] border border-border">
                            {documents.map((document) => (
                              <li
                                key={text(document, 'documentId')}
                                className="flex items-center justify-between gap-3 px-4 py-3"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-fg">
                                    {text(document, 'documentTypeName') || 'Giấy tờ doanh nghiệp'}
                                  </p>
                                  <p className="truncate text-xs text-fg-secondary">
                                    {text(document, 'fileName')}
                                  </p>
                                </div>
                                <FilePreviewButton
                                  compact
                                  load={(signal, page) =>
                                    applicationApi.viewApprovedDocument(
                                      scope,
                                      id,
                                      text(document, 'documentId'),
                                      signal,
                                      page,
                                    )
                                  }
                                  name={text(document, 'fileName')}
                                />
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-fg-secondary">Hồ sơ chưa có giấy tờ.</p>
                        )}
                      </div>
                    ) : (
                      <Alert tone="warning">
                        Chưa có hồ sơ doanh nghiệp đã duyệt. Hồ sơ phải được quản trị nền tảng duyệt
                        trước khi gửi yêu cầu gia nhập.
                      </Alert>
                    )}
                  </RecordPanel>
                </>
              )}
            </div>
            <RecordPanel title="Tình trạng yêu cầu">
              <div className="flex flex-col gap-4">
                {prior ? (
                  <Alert tone={prior.tone} title="Đã từng là hội viên">
                    {prior.text}
                  </Alert>
                ) : null}
                <dl className="grid grid-cols-2 gap-3">
                  <Fact label="Ngày gửi">
                    {app.submittedAt ? formatDate(text(app, 'submittedAt')) : '—'}
                  </Fact>
                  <Fact label="Hạn xét duyệt">
                    {app.expiresAt ? formatDate(text(app, 'expiresAt')) : '—'}
                  </Fact>
                  <Fact label={withdrawn ? 'Ngày rút' : 'Ngày xử lý'}>
                    {app.reviewedAt ? formatDate(text(app, 'reviewedAt')) : 'Chưa xử lý'}
                  </Fact>
                </dl>
                {text(app, 'decisionReason') ? (
                  <Alert
                    tone={status === 'REJECTED' ? 'warning' : 'info'}
                    title="Phản hồi của hiệp hội"
                  >
                    {text(app, 'decisionReason')}
                  </Alert>
                ) : null}
                {withdrawn ? (
                  <p className="text-sm text-fg-secondary">
                    Doanh nghiệp đã rút yêu cầu. Hiệp hội không cần xử lý thêm.
                  </p>
                ) : null}
                {expired ? (
                  <Alert tone="info">
                    Hiệp hội chưa xét duyệt trong 30 ngày nên yêu cầu đã hết hạn. Doanh nghiệp có
                    thể gửi yêu cầu mới.
                  </Alert>
                ) : null}
                {decide ? (
                  <p className="text-sm text-fg-secondary">
                    Cần xét duyệt trước hết ngày {formatDate(text(app, 'expiresAt')) ?? '—'}; quá
                    hạn thì yêu cầu tự hết hạn.
                  </p>
                ) : null}
                {decide && !verified ? (
                  <Alert tone="warning">
                    Chỉ chấp nhận được khi hồ sơ doanh nghiệp đã được quản trị nền tảng duyệt và
                    doanh nghiệp đang hoạt động.
                  </Alert>
                ) : null}
                {decide && verified ? (
                  <p className="text-sm text-fg-secondary">
                    Đối chiếu thông tin và giấy tờ của doanh nghiệp, rồi chấp nhận hoặc từ chối bằng
                    nút ở đầu trang.
                  </p>
                ) : null}
                {status === 'APPROVED' ? (
                  <Alert tone="success">Hiệp hội đã chấp nhận yêu cầu.</Alert>
                ) : null}
              </div>
            </RecordPanel>
          </div>
        ) : null}
        <ConfirmDialog
          open={approving}
          title={`Chấp nhận ${name} gia nhập?`}
          description="Doanh nghiệp sẽ được báo để chọn gói và thanh toán. Khi thanh toán xong, doanh nghiệp mới có quyền hội viên."
          confirmLabel="Chấp nhận gia nhập"
          confirmVariant="primary"
          busy={resource.busy}
          confirmDisabled={!resource.writable || !verified}
          onConfirm={() =>
            void decideAs(
              'approve',
              {},
              `Đã chấp nhận ${name}. Doanh nghiệp cần chọn gói và thanh toán để có quyền hội viên.`,
            )
          }
          onCancel={() => setApproving(false)}
        />
        <FormDialog
          open={rejecting}
          title="Từ chối gia nhập"
          description="Nhập lý do để doanh nghiệp biết quyết định của hiệp hội."
          onClose={() => setRejecting(false)}
          size="md"
        >
          <RecordForm
            fields={[
              {
                key: 'reason',
                label: 'Lý do từ chối',
                required: true,
                max: 2000,
                kind: 'multiline',
              },
            ]}
            busy={!resource.writable}
            label="Xác nhận từ chối"
            onSave={(input) => decideAs('reject', input, `Đã từ chối ${name}.`)}
          />
          {resource.error ? <ResourceFeedback {...resource} /> : null}
        </FormDialog>
      </div>
    </TenantColorScope>
  );
}
