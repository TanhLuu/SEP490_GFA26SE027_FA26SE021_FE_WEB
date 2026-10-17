import { DocumentViewButton } from '@/features/company/components/DocumentPreview';
import { NamedRecordFacts as RecordFacts } from '@/features/directory/components/DisplayNames';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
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
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const base = association
    ? `${associationPath(scopeId ?? '')}/membership-applications/${id}`
    : `${MEMBERSHIP_API}/membership-applications/${id}`;
  const resource = useResource<Row>(base);
  const [accepted, setAccepted] = useState(false);
  const app = resource.data ? row(resource.data.application) : null;
  const company = row(resource.data?.company ?? {});
  const approved = row(resource.data?.approvedBusinessRegistration ?? {});
  const isOwner = app?.companyId === scopeId;
  const editable = app && text(app, 'status') === 'DRAFT';
  const verified = approved.status === 'APPROVED' && company.status === 'ACTIVE';
  return (
    <TenantColorScope tenantId={association ? null : app ? text(app, 'tenantId') || null : null}>
      <div className="w-full max-w-5xl space-y-6">
        <h1 className="text-h1 font-bold">Yêu cầu gia nhập hiệp hội</h1>
        <ResourceFeedback {...resource} />
        {accepted ? (
          <Alert tone="success">
            Đã chấp nhận gia nhập. Doanh nghiệp có thể chọn gói hội viên và thanh toán.
          </Alert>
        ) : null}
        {app && resource.data ? (
          <>
            <RecordPanel title="Thông tin yêu cầu">
              <RecordFacts
                value={app}
                fields={{
                  status: 'Trạng thái',
                  submittedAt: 'Ngày gửi',
                  reviewedAt: 'Ngày xử lý',
                  decisionReason: 'Ghi chú / lý do từ chối',
                }}
              />
              {!association && app.status === 'SUBMITTED' ? (
                <Alert>Đã gửi yêu cầu. Hiệp hội đang xem xét hồ sơ doanh nghiệp của bạn.</Alert>
              ) : null}
              {app.status === 'APPROVED' ? (
                <Alert>
                  Hiệp hội đã chấp nhận yêu cầu. Chọn gói và thanh toán để kích hoạt quyền hội viên.
                  {!association ? (
                    <Link className="ml-2 text-primary underline" to="/business/memberships">
                      Mở Hiệp hội & gói
                    </Link>
                  ) : null}
                </Alert>
              ) : null}
            </RecordPanel>
            <RecordPanel title="Doanh nghiệp">
              <RecordFacts
                value={{
                  ...company,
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
                  <RecordFacts value={approved} fields={{ reviewedAt: 'Ngày Super Admin duyệt' }} />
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
                        value={document}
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
            {!association && isOwner && editable ? (
              <Button
                disabled={!resource.writable || !canSubmitApplication(resource.data)}
                onClick={() => void resource.mutate(`${base}/submit`, { version: version(app) })}
              >
                Gửi yêu cầu gia nhập
              </Button>
            ) : null}
            {association && app.status === 'SUBMITTED' ? (
              <RecordPanel title="Quyết định gia nhập">
                <RecordForm
                  fields={[]}
                  busy={!resource.writable || !verified}
                  label="Chấp nhận gia nhập"
                  onSave={async () => {
                    const outcome = await resource.mutate(`${base}/approve`, {
                      version: version(app),
                    });
                    if (outcome.status === 'success') setAccepted(true);
                  }}
                />
                <details>
                  <summary>Từ chối gia nhập</summary>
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
                    label="Từ chối gia nhập"
                    onSave={async (input) => {
                      if (window.confirm('Từ chối yêu cầu gia nhập hiệp hội này?'))
                        await resource.mutate(`${base}/reject`, {
                          ...input,
                          version: version(app),
                        });
                    }}
                  />
                </details>
              </RecordPanel>
            ) : null}
          </>
        ) : null}
      </div>
    </TenantColorScope>
  );
}
