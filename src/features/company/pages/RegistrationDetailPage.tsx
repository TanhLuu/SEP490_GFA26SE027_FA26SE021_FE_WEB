import type { RegistrationDocumentChecklist } from '../model/documentTypes';
import { DocumentChecklistNotice } from '../components/DocumentChecklistNotice';
import { ApplicantRegistrationWorkspace } from '../components/ApplicantRegistrationWorkspace';
import { RegistrationApprovalProgress } from '../components/RegistrationApprovalProgress';
import { companyFailureMessage } from '../model/companyProfileValidation';
import { RegistrationTimeline } from '../components/RegistrationTimeline';
import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';
import { useState } from 'react';

import { RegistrationReviewActions } from '../components/RegistrationReviewActions';
import { Link, useParams } from 'react-router';

import { normalizeError } from '@/core/errors';

import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, ConfirmDialog, PageHeader, StatusBadge } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { registrationApi } from '../api/companyApi';
import { registrationFields } from '../model/companyContracts';

export function RegistrationDetailPage({
  admin = false,
  registrationId,
  embedded = false,
  onChanged,
}: {
  admin?: boolean;
  registrationId?: string;
  embedded?: boolean;
  onChanged?: () => void;
}) {
  const params = useParams();
  const id = registrationId ?? params.id ?? '';
  const resource = useResource<Row>(
    (signal) => registrationApi.get(id, admin, signal),
    [id, admin],
  );
  const history = useResource<Row[]>(
    (signal) => registrationApi.history(id, admin, signal),
    [id, admin],
  );
  const evidence = useResource<Row[]>(
    (signal) => registrationApi.documents(id, admin, signal),
    [id, admin],
  );
  const [success, setSuccess] = useState('');
  const [deletingDocument, setDeletingDocument] = useState<Row | null>(null);
  const reg = resource.data ? row(resource.data.registration) : null;
  const company = resource.data ? row(resource.data.company) : null;
  const status = reg ? text(reg, 'status') : '';
  const editable = !admin && ['DRAFT', 'NEED_MORE_INFO', 'REJECTED'].includes(status);
  const returned = ['NEED_MORE_INFO', 'REJECTED'].includes(status);
  const lastDecision = [...(history.data ?? [])]
    .filter((item) => text(item, 'toStatus') === status)
    .sort((a, b) => Date.parse(text(b, 'changedAt')) - Date.parse(text(a, 'changedAt')))[0];
  const reason = reg
    ? text(reg, 'decisionReason') || (returned && lastDecision ? text(lastDecision, 'reason') : '')
    : '';

  async function action(name: string, decisionReason?: string) {
    if (!reg) return false;
    setSuccess('');
    const result = await resource.mutate((context) =>
      registrationApi.act(
        id,
        admin,
        name,
        {
          version: version(reg),
          ...(admin && name === 'request-more-info' ? { reason: decisionReason?.trim() } : {}),
        },
        context,
      ),
    );
    if (result.status !== 'success') {
      if (
        result.status === 'error' &&
        normalizeError(result.error).code === 'REGISTRATION_DOCUMENTS_REQUIRED'
      ) {
        resource.reload();
        evidence.reload();
      }
      return false;
    }
    setSuccess(
      name === 'approve'
        ? 'Đã duyệt hồ sơ doanh nghiệp.'
        : name === 'request-more-info'
          ? 'Đã lưu yêu cầu bổ sung để doanh nghiệp xem và cập nhật.'
          : 'Đã gửi hồ sơ xét duyệt. Bạn có thể theo dõi kết quả tại đây.',
    );
    onChanged?.();
    history.reload();
    evidence.reload();
    return true;
  }
  return (
    <div className="sa-record-page sa-registration-record mx-auto w-full max-w-6xl space-y-6">
      {!embedded ? (
        <PageHeader
          title={admin ? 'Xét duyệt hồ sơ doanh nghiệp' : 'Hồ sơ đăng ký doanh nghiệp'}
          description={
            admin
              ? 'Đối chiếu thông tin, giấy tờ và ghi rõ kết quả xét duyệt.'
              : 'Theo dõi hồ sơ, bổ sung giấy tờ và xem kết quả xét duyệt.'
          }
        />
      ) : null}
      {admin && !embedded ? (
        <Link className="text-primary underline" to="/admin/companies?tab=registrations">
          Về hồ sơ đăng ký
        </Link>
      ) : null}
      <ResourceFeedback
        {...resource}
        message={
          resource.error?.code === 'REGISTRATION_SUPPLEMENT_REQUIRED'
            ? 'Bạn cần sửa thông tin doanh nghiệp hoặc bổ sung tài liệu sau lần trả hồ sơ trước khi gửi lại.'
            : companyFailureMessage(resource.error?.code)
        }
      />
      {success ? <Alert tone="success">{success}</Alert> : null}
      <ConfirmDialog
        open={!!deletingDocument}
        title="Xóa giấy tờ"
        description={`Xóa "${deletingDocument ? text(deletingDocument, 'fileName') : ''}" khỏi hồ sơ. Nếu xóa giấy đăng ký kinh doanh, bạn cần tải giấy hợp lệ lên lại trước khi gửi.`}
        confirmLabel="Xóa tệp"
        cancelLabel="Quay lại"
        busy={resource.busy}
        confirmDisabled={
          !resource.writable ||
          !editable ||
          !deletingDocument ||
          evidence.loading ||
          !!evidence.error
        }
        onCancel={() => setDeletingDocument(null)}
        onConfirm={() => {
          if (!reg || !deletingDocument) return;
          void resource
            .mutate((context) =>
              registrationApi.deleteDocument(
                id,
                text(deletingDocument, 'documentId'),
                version(reg),
                context,
              ),
            )
            .then((result) => {
              if (result.status === 'success') {
                setDeletingDocument(null);
                setSuccess('Đã xóa giấy tờ khỏi hồ sơ.');
                evidence.reload();
              }
            });
        }}
      >
        {resource.error ? (
          <ResourceFeedback
            loading={resource.loading}
            busy={false}
            error={resource.error}
            reload={() => {
              resource.reload();
              evidence.reload();
            }}
          />
        ) : null}
      </ConfirmDialog>
      {reg && company ? (
        admin ? (
          <div className="management-detail-columns">
            <div className="management-content">
              {!embedded ? (
                <RecordPanel title={text(company, 'displayName') || 'Thông tin doanh nghiệp'}>
                  <RecordFacts
                    value={{
                      ...company,
                      email: text(company, 'email') || 'Không có',
                      phone: text(company, 'phone') || 'Không có',
                      address: text(company, 'address') || 'Không có',
                    }}
                    fields={Object.fromEntries(
                      registrationFields
                        .filter((field) => field.key !== 'logoObjectKey')
                        .map((field) => [field.key, field.label]),
                    )}
                  />
                  <p className="mt-4 text-body">
                    Ngành nghề:{' '}
                    {rows(resource.data?.industries ?? [])
                      .map((item) => text(item, 'name'))
                      .join(', ') || 'Chưa chọn'}
                  </p>
                </RecordPanel>
              ) : null}
              <RecordPanel title="Tài liệu minh chứng">
                <ResourceFeedback {...evidence} />
                {status !== 'APPROVED' ? (
                  <DocumentChecklistNotice
                    checklist={
                      resource.data?.documentChecklist as RegistrationDocumentChecklist | undefined
                    }
                  />
                ) : null}
                <div className="mt-4 space-y-3">
                  {evidence.data?.map((document) => (
                    <div
                      key={text(document, 'documentId')}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-page p-4"
                    >
                      <div>
                        <p className="font-medium">{text(document, 'fileName')}</p>
                        <p className="text-caption text-fg-muted">
                          {text(document, 'documentTypeName') || 'Giấy tờ doanh nghiệp'}
                        </p>
                      </div>
                      <FilePreviewButton
                        load={(signal) =>
                          registrationApi.viewDocument(
                            id,
                            admin,
                            text(document, 'documentId'),
                            signal,
                          )
                        }
                        name={text(document, 'fileName')}
                      />
                    </div>
                  ))}
                </div>
              </RecordPanel>
              <RecordPanel title="Lịch sử">
                <ResourceFeedback {...history} />
                <RegistrationTimeline registration={reg} history={history.data ?? []} />
              </RecordPanel>
            </div>
            <div className="management-content">
              <RecordPanel title="Tình trạng hồ sơ">
                <div className="space-y-4">
                  <StatusBadge
                    label={registrationStatusLabels[status] ?? 'Chưa xác định'}
                    tone={returned ? 'warning' : status === 'APPROVED' ? 'success' : 'info'}
                  />
                  <RecordFacts
                    value={reg}
                    fields={{ submittedAt: 'Ngày gửi', reviewedAt: 'Ngày xử lý' }}
                    renderValue={(key) => registrationDate(reg[key])}
                  />
                  {reason ? (
                    <Alert
                      tone={returned ? 'warning' : 'info'}
                      title={
                        status === 'NEED_MORE_INFO' ? 'Nội dung cần bổ sung' : 'Lý do xét duyệt'
                      }
                    >
                      {reason}
                    </Alert>
                  ) : null}
                </div>
              </RecordPanel>
              <RecordPanel title="Xét duyệt hồ sơ">
                <RegistrationReviewActions
                  status={status}
                  writable={resource.writable}
                  busy={resource.busy}
                  error={resource.error}
                  onReload={resource.reload}
                  onAction={action}
                />
              </RecordPanel>
            </div>
          </div>
        ) : (
          <ApplicantRegistrationWorkspace
            key={id}
            registrationId={id}
            resource={resource}
            evidence={evidence}
            history={history}
            reason={reason}
            approval={
              <RegistrationApprovalProgress
                source={resource}
                registration={{ ...reg, companyId: text(company, 'companyId') }}
              />
            }
            onSave={async (fields) => {
              const result = await resource.mutate((context) =>
                registrationApi.update(
                  id,
                  { ...fields, version: version(reg), companyVersion: version(company) },
                  context,
                ),
              );
              if (result.status === 'success') {
                setSuccess('Đã lưu thông tin doanh nghiệp.');
                return true;
              }
              return false;
            }}
            onAction={action}
            onDelete={setDeletingDocument}
            onRefresh={() => {
              resource.reload();
              evidence.reload();
              history.reload();
            }}
          />
        )
      ) : null}
    </div>
  );
}
