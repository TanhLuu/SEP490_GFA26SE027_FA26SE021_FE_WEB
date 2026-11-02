import { ReportSupportProblem } from '@/features/platform/components/ReportSupportProblem';
import { applicationStatus } from '../model/businessMembershipPresentation';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { formatDate } from '@/shared/utils/formatMoney';
import { DocumentViewButton } from '@/features/company/components/DocumentPreview';
import { NamedRecordFacts as RecordFacts } from '@/features/directory/components/DisplayNames';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert, FormDialog, PageHeader, StatusBadge } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { DocumentDownload } from '@/features/company/components/DocumentFiles';
import {
  MEMBERSHIP_API,
  associationPath,
  canSubmitApplication,
} from '../model/membershipContracts';

export function ApplicationDetailPage({ association = false }: { association?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const navigate = useNavigate();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const base = association
    ? `${associationPath(scopeId ?? '')}/membership-applications/${id}`
    : `${MEMBERSHIP_API}/membership-applications/${id}`;
  const resource = useResource<Row>(base);
  const [rejecting, setRejecting] = useState(false);
  const app = resource.data ? row(resource.data.application) : null;
  const company = row(resource.data?.company ?? {});
  const approved = row(resource.data?.approvedBusinessRegistration ?? {});
  const isOwner = app?.companyId === scopeId;
  const editable = app && text(app, 'status') === 'DRAFT';
  const verified = approved.status === 'APPROVED' && company.status === 'ACTIVE';
  return (
    <TenantColorScope tenantId={association ? null : app ? text(app, 'tenantId') || null : null}>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <PageHeader
          actions={
            !association && app ? (
              <ReportSupportProblem area="business" tenantId={text(app, 'tenantId')} />
            ) : undefined
          }
          title="Yêu cầu gia nhập hiệp hội"
          description="Theo dõi kết quả và bước tiếp theo của yêu cầu gia nhập."
          breadcrumbs={
            association
              ? undefined
              : [
                  { label: 'Hiệp hội & gói', to: '/business/memberships' },
                  { label: 'Yêu cầu đã gửi', to: '/business/memberships?tab=applications' },
                  { label: 'Chi tiết yêu cầu' },
                ]
          }
        />
        <ResourceFeedback {...resource} />
        {app && resource.data ? (
          <>
            <RecordPanel title="Thông tin yêu cầu">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-h3 font-semibold">
                  <EntityName kind="tenant" id={text(app, 'tenantId')} />
                </h2>
                <StatusBadge
                  label={applicationStatus[text(app, 'status')]?.label ?? 'Đang cập nhật'}
                  tone={applicationStatus[text(app, 'status')]?.tone ?? 'neutral'}
                />
              </div>
              <RecordFacts
                value={{
                  ...app,
                  submittedAt: app.submittedAt ? formatDate(text(app, 'submittedAt')) : 'Chưa gửi',
                  reviewedAt: app.reviewedAt ? formatDate(text(app, 'reviewedAt')) : 'Chưa xử lý',
                }}
                fields={{
                  submittedAt: 'Ngày gửi',
                  reviewedAt: 'Ngày xử lý',
                  decisionReason: 'Phản hồi của hiệp hội',
                }}
              />
              {!association && editable ? (
                <p className="mt-4 text-body text-fg-secondary">
                  Đây là bản nháp. Kiểm tra hồ sơ bên dưới rồi bấm gửi để hiệp hội xét duyệt. Chưa
                  phát sinh khoản thanh toán.
                </p>
              ) : null}
              {!association && app.status === 'SUBMITTED' ? (
                <Alert>Đã gửi yêu cầu. Hiệp hội đang xem xét hồ sơ doanh nghiệp của bạn.</Alert>
              ) : null}
              {app.status === 'APPROVED' ? (
                <Alert>
                  Hiệp hội đã chấp nhận yêu cầu. Mở Hiệp hội & gói để xem tư cách hội viên và quản
                  lý gói.
                  {!association ? (
                    <Link className="ml-2 text-primary underline" to="/business/memberships">
                      Mở Hiệp hội & gói
                    </Link>
                  ) : null}
                </Alert>
              ) : null}
              <div className="mt-5">
                {!association && isOwner && editable ? (
                  <Button
                    disabled={!resource.writable || !canSubmitApplication(resource.data)}
                    onClick={() =>
                      void resource.mutate(`${base}/submit`, { version: version(app) })
                    }
                  >
                    Gửi yêu cầu gia nhập
                  </Button>
                ) : null}
              </div>
            </RecordPanel>
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <RecordPanel title="Thông tin doanh nghiệp">
                <RecordFacts
                  value={{
                    ...company,
                    status:
                      company.status === 'ACTIVE'
                        ? 'Đang hoạt động'
                        : company.status === 'SUSPENDED'
                          ? 'Đang đình chỉ'
                          : 'Chưa hoạt động',
                    foundedDate: formatDate(text(company, 'foundedDate')),
                    email: text(company, 'email') || 'Không có',
                    phone: text(company, 'phone') || 'Không có',
                    address: text(company, 'address') || 'Không có',
                  }}
                  fields={{
                    legalName: 'Tên pháp lý',
                    displayName: 'Tên hiển thị',
                    taxId: 'Mã số thuế',
                    email: 'Email doanh nghiệp',
                    phone: 'Số điện thoại doanh nghiệp',
                    address: 'Địa chỉ',
                    status: 'Trạng thái',
                    foundedDate: 'Ngày thành lập',
                    description: 'Giới thiệu',
                  }}
                />
              </RecordPanel>
              <RecordPanel title="Hồ sơ doanh nghiệp đã được Super Admin duyệt">
                {approved.status === 'APPROVED' ? (
                  <>
                    <RecordFacts
                      value={{ ...approved, reviewedAt: formatDate(text(approved, 'reviewedAt')) }}
                      fields={{ reviewedAt: 'Ngày Super Admin duyệt' }}
                    />
                    <p>
                      Hiệp hội xem hồ sơ này để quyết định gia nhập. Doanh nghiệp không phải nộp lại
                      tài liệu.
                    </p>
                    {rows(approved.documents).map((document) => (
                      <div
                        key={text(document, 'documentId')}
                        className="space-y-2 border-t border-border pt-3"
                      >
                        <RecordFacts
                          value={{
                            ...document,
                            documentType:
                              text(document, 'documentTypeName') || 'Giấy tờ doanh nghiệp',
                          }}
                          fields={{ fileName: 'Tên tệp', documentType: 'Loại tài liệu' }}
                        />
                        {association ? (
                          <DocumentViewButton
                            path={`${base}/approved-business-documents/${text(document, 'documentId')}/view`}
                            name={text(document, 'fileName')}
                          />
                        ) : (
                          <DocumentDownload
                            path={`${base}/approved-business-documents/${text(document, 'documentId')}/download`}
                            fileName={text(document, 'fileName')}
                          />
                        )}
                      </div>
                    ))}
                    {rows(approved.documents).length === 0 ? (
                      <p>Chưa có tài liệu để tải xuống.</p>
                    ) : null}
                  </>
                ) : (
                  <Alert tone="warning">
                    Chưa có hồ sơ doanh nghiệp đã duyệt để hiệp hội xem. Hồ sơ phải được Super Admin
                    duyệt trước khi gửi yêu cầu gia nhập.
                  </Alert>
                )}
              </RecordPanel>
            </div>
          </>
        ) : null}
        {association && app?.status === 'SUBMITTED' ? (
          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
            <Button
              disabled={!resource.writable || !verified}
              onClick={() =>
                void resource
                  .mutate(`${base}/approve`, { version: version(app) })
                  .then((outcome) => {
                    if (outcome.status === 'success')
                      navigate('/association/memberships', { replace: true });
                  })
              }
            >
              Chấp nhận gia nhập
            </Button>
            <Button
              variant="danger"
              disabled={!resource.writable}
              onClick={() => setRejecting(true)}
            >
              Từ chối gia nhập
            </Button>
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
              const outcome = await resource.mutate(`${base}/reject`, {
                ...input,
                version: version(app ?? {}),
              });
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
