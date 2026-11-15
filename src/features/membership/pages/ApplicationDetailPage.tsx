import { ReportSupportProblem } from '@/features/support';
import { applicationStatus } from '../model/businessMembershipPresentation';
import { EntityName, NamedRecordFacts as RecordFacts } from '@/features/directory';
import { formatDate } from '@/shared/utils/formatMoney';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { TenantColorScope } from '@/features/tenant';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert, FormDialog, PageHeader, StatusBadge } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { applicationApi } from '../api/membershipApi';
import { canSubmitApplication } from '../model/membershipContracts';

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
 * and decision on the right; the Business Owner follows the same request from its side. A draft or a request the
 * company has withdrawn shares no dossier with the association.
 */
export function ApplicationDetailPage({ association = false }: { association?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const navigate = useNavigate();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const scope = { association, scopeId: scopeId ?? '' };
  const resource = useResource<Row>(
    (signal) => applicationApi.get(scope, id, signal),
    [association, scopeId, id],
  );
  const [rejecting, setRejecting] = useState(false);
  const app = resource.data ? row(resource.data.application) : null;
  const company = row(resource.data?.company ?? {});
  const approved = row(resource.data?.approvedBusinessRegistration ?? {});
  const status = app ? text(app, 'status') : '';
  const isOwner = app?.companyId === scopeId;
  const editable = status === 'DRAFT';
  const withdrawn = status === 'WITHDRAWN';
  const verified = approved.status === 'APPROVED' && company.status === 'ACTIVE';
  const companyName = text(company, 'displayName') || text(company, 'legalName');
  // No dossier while loading, for a draft or after withdrawal: the field is then absent.
  const documents = Array.isArray(approved.documents) ? rows(approved.documents) : [];
  const statusBadge = app ? (
    <StatusBadge
      label={applicationStatus[status]?.label ?? 'Đang cập nhật'}
      tone={applicationStatus[status]?.tone ?? 'neutral'}
    />
  ) : null;
  const decide = association && status === 'SUBMITTED' && app;
  return (
    <TenantColorScope tenantId={association ? null : app ? text(app, 'tenantId') || null : null}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader
          title={association && companyName ? companyName : 'Yêu cầu gia nhập hiệp hội'}
          meta={statusBadge}
          description={
            association ? (
              'Yêu cầu gia nhập hiệp hội'
            ) : app ? (
              <>
                Gửi tới <EntityName kind="tenant" id={text(app, 'tenantId')} />
              </>
            ) : (
              'Theo dõi kết quả và bước tiếp theo của yêu cầu gia nhập.'
            )
          }
          breadcrumbs={
            association
              ? undefined
              : [
                  { label: 'Hiệp hội & gói', to: '/business/memberships' },
                  { label: 'Yêu cầu đã gửi', to: '/business/memberships?tab=applications' },
                  { label: 'Chi tiết yêu cầu' },
                ]
          }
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
                  onClick={() =>
                    void resource
                      .mutate((context) =>
                        applicationApi.act(
                          scope,
                          id,
                          'approve',
                          { version: version(app) },
                          context,
                        ),
                      )
                      .then((outcome) => {
                        if (outcome.status === 'success')
                          navigate('/association/memberships', { replace: true });
                      })
                  }
                >
                  Chấp nhận gia nhập
                </Button>
              </>
            ) : !association && app ? (
              <ReportSupportProblem area="business" tenantId={text(app, 'tenantId')} />
            ) : undefined
          }
        />
        <ResourceFeedback {...resource} />
        {app && resource.data ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex min-w-0 flex-col gap-5">
              {association && (withdrawn || editable) ? (
                <RecordPanel title="Doanh nghiệp">
                  <RecordFacts
                    value={company}
                    fields={{ legalName: 'Tên pháp lý', displayName: 'Tên hiển thị' }}
                  />
                  <p className="mt-4 text-body text-fg-secondary">
                    {withdrawn
                      ? 'Doanh nghiệp đã rút yêu cầu nên hồ sơ, giấy tờ và thông tin liên hệ không còn được chia sẻ với hiệp hội.'
                      : 'Doanh nghiệp chưa gửi yêu cầu nên hồ sơ chưa được chia sẻ với hiệp hội.'}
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
                  <RecordPanel title="Giấy tờ đã được Super Admin duyệt">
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
                                    association
                                      ? applicationApi.viewApprovedDocument(
                                          scope,
                                          id,
                                          text(document, 'documentId'),
                                          signal,
                                          page,
                                        )
                                      : applicationApi.downloadApprovedDocument(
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
                        Chưa có hồ sơ doanh nghiệp đã duyệt. Hồ sơ phải được Super Admin duyệt trước
                        khi gửi yêu cầu gia nhập.
                      </Alert>
                    )}
                  </RecordPanel>
                </>
              )}
            </div>
            <RecordPanel title="Tình trạng yêu cầu">
              <div className="flex flex-col gap-4">
                {association ? null : (
                  <p className="text-sm font-medium text-fg">
                    <EntityName kind="tenant" id={text(app, 'tenantId')} />
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-3">
                  <Fact label="Ngày gửi">
                    {app.submittedAt ? formatDate(text(app, 'submittedAt')) : 'Chưa gửi'}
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
                    {association
                      ? 'Doanh nghiệp đã rút yêu cầu. Hiệp hội không cần xử lý thêm.'
                      : 'Bạn đã rút yêu cầu này. Có thể gửi yêu cầu mới bất cứ lúc nào.'}
                  </p>
                ) : null}
                {decide && !verified ? (
                  <Alert tone="warning">
                    Chỉ chấp nhận được khi hồ sơ doanh nghiệp đã được Super Admin duyệt và doanh
                    nghiệp đang hoạt động.
                  </Alert>
                ) : null}
                {decide && verified ? (
                  <p className="text-sm text-fg-secondary">
                    Đối chiếu thông tin và giấy tờ bên trái rồi chấp nhận hoặc từ chối ở đầu trang.
                  </p>
                ) : null}
                {!association && editable ? (
                  <p className="text-sm text-fg-secondary">
                    Đây là bản nháp. Kiểm tra hồ sơ rồi bấm gửi để hiệp hội xét duyệt. Chưa phát
                    sinh khoản thanh toán.
                  </p>
                ) : null}
                {!association && status === 'SUBMITTED' ? (
                  <p className="text-sm text-fg-secondary">
                    Hiệp hội đang xem xét hồ sơ doanh nghiệp của bạn.
                  </p>
                ) : null}
                {status === 'APPROVED' ? (
                  <Alert tone="success">
                    Hiệp hội đã chấp nhận yêu cầu.
                    {!association ? (
                      <Link className="ml-1 text-primary underline" to="/business/memberships">
                        Mở Hiệp hội & gói
                      </Link>
                    ) : null}
                  </Alert>
                ) : null}
                {!association && isOwner && editable ? (
                  <Button
                    disabled={!resource.writable || !canSubmitApplication(resource.data)}
                    onClick={() =>
                      void resource.mutate((context) =>
                        applicationApi.act(scope, id, 'submit', { version: version(app) }, context),
                      )
                    }
                  >
                    Gửi yêu cầu gia nhập
                  </Button>
                ) : null}
              </div>
            </RecordPanel>
          </div>
        ) : null}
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
            onSave={async (input) => {
              const outcome = await resource.mutate((context) =>
                applicationApi.act(
                  scope,
                  id,
                  'reject',
                  { ...input, version: version(app ?? {}) },
                  context,
                ),
              );
              if (outcome.status === 'success') {
                setRejecting(false);
                navigate('/association/memberships', { replace: true });
              }
            }}
          />
        </FormDialog>
      </div>
    </TenantColorScope>
  );
}
