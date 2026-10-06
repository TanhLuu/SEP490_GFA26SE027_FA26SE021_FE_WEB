import { useState } from 'react';
import { useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import { RecordPanel, RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { documentFields } from '@/features/company/model/companyContracts';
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
  const [result, setResult] = useState<Row>();
  const app = resource.data ? row(resource.data.application) : null;
  const editable =
    app && resource.writable && ['DRAFT', 'NEED_MORE_INFO'].includes(text(app, 'status'));
  const isOwner = app?.companyId === scopeId;
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Hồ sơ hội viên</h1>
      <ResourceFeedback {...resource} />
      {result ? (
        <Alert tone="success">
          Đã duyệt. Trạng thái hội viên: {text(row(result.membership), 'status')}. Tạo hóa đơn:{' '}
          {text(result, 'invoiceProvisioningStatus')}. Hóa đơn chưa tạo thành công không đồng nghĩa
          miễn phí.
        </Alert>
      ) : null}
      {app && resource.data ? (
        <>
          <RecordPanel title={`Hồ sơ ${id}`}>
            <RecordFacts
              value={app}
              fields={{
                status: 'Trạng thái',
                tenantId: 'Hiệp hội',
                companyId: 'Doanh nghiệp',
                requestedTierId: 'Hạng mong muốn',
                decisionReason: 'Lý do xét duyệt',
                submittedAt: 'Ngày gửi',
                reviewedAt: 'Ngày xét duyệt',
              }}
            />
            <RecordFacts
              value={row(resource.data.company)}
              fields={{
                displayName: 'Doanh nghiệp',
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                description: 'Giới thiệu',
              }}
            />
            {app.status === 'APPROVED' ? (
              <Alert>
                Hồ sơ đã được duyệt. Xem Hội viên để biết trạng thái hiệu lực và khoản phí liên
                quan.
              </Alert>
            ) : null}
            {!association && isOwner && editable ? (
              <RecordForm
                key={`tier-${version(app)}`}
                fields={[{ key: 'requestedTierId', label: 'Mã hạng mong muốn', kind: 'reference' }]}
                initial={app}
                busy={!resource.writable}
                onSave={async (f) => {
                  await resource.mutate(base, { ...f, version: version(app) }, 'PUT');
                }}
              />
            ) : null}
          </RecordPanel>
          <RecordPanel title="Yêu cầu theo hồ sơ lúc tạo">
            {rows(resource.data.requirements).length === 0 ? <p>Không có yêu cầu.</p> : null}
            {rows(resource.data.requirements).map((r) => (
              <div
                key={text(r, 'applicationRequirementId')}
                className="my-4 border-t border-border pt-4"
              >
                <RecordFacts
                  value={r}
                  fields={{
                    requirementNameSnapshot: 'Yêu cầu',
                    requirementTypeSnapshot: 'Loại',
                    isRequiredSnapshot: 'Bắt buộc',
                    responseText: 'Câu trả lời',
                  }}
                />
                {!association &&
                isOwner &&
                editable &&
                r.requirementTypeSnapshot === 'INFORMATION' ? (
                  <RecordForm
                    key={`${r.applicationRequirementId}-${version(app)}`}
                    fields={[
                      { key: 'responseText', label: 'Câu trả lời', max: 4000, kind: 'multiline' },
                    ]}
                    initial={r}
                    busy={!resource.writable}
                    onSave={async (f) => {
                      await resource.mutate(
                        `${base}/requirements/${r.applicationRequirementId}/response`,
                        { ...f, version: version(app) },
                        'PUT',
                      );
                    }}
                  />
                ) : null}
              </div>
            ))}
          </RecordPanel>
          <RecordPanel title="Minh chứng tài liệu">
            <Alert>
              Chỉ ghi nhận metadata và object reference. Chưa có tải lên hoặc tải xuống nội dung
              tệp.
            </Alert>
            {rows(resource.data.documents).map((r) => (
              <div className="my-4" key={text(r, 'documentId')}>
                <RecordFacts
                  value={r}
                  fields={{
                    fileName: 'Tên tệp',
                    documentType: 'Loại',
                    objectKey: 'Tham chiếu',
                    checksumSha256: 'SHA-256',
                  }}
                />
                {!association && isOwner && editable ? (
                  <details>
                    <summary>Sửa metadata</summary>
                    <RecordForm
                      key={`${r.documentId}-${version(app)}`}
                      fields={[
                        {
                          key: 'applicationRequirementId',
                          label: 'Yêu cầu tài liệu',
                          options: Object.fromEntries(
                            rows(resource.data?.requirements)
                              .filter((r) => r.requirementTypeSnapshot === 'DOCUMENT')
                              .map((r) => [
                                text(r, 'applicationRequirementId'),
                                text(r, 'requirementNameSnapshot'),
                              ]),
                          ),
                        },
                        ...documentFields,
                      ]}
                      initial={r}
                      busy={!resource.writable}
                      onSave={async (f) => {
                        await resource.mutate(
                          `${base}/documents/${r.documentId}`,
                          { ...f, version: version(app) },
                          'PUT',
                        );
                      }}
                    />
                  </details>
                ) : null}
              </div>
            ))}
            {!association && isOwner && editable ? (
              <RecordForm
                key={`document-${version(app)}`}
                fields={[
                  {
                    key: 'applicationRequirementId',
                    label: 'Yêu cầu tài liệu',
                    options: Object.fromEntries(
                      rows(resource.data.requirements)
                        .filter((r) => r.requirementTypeSnapshot === 'DOCUMENT')
                        .map((r) => [
                          text(r, 'applicationRequirementId'),
                          text(r, 'requirementNameSnapshot'),
                        ]),
                    ),
                  },
                  ...documentFields,
                ]}
                busy={!resource.writable}
                onSave={async (f) => {
                  await resource.mutate(`${base}/documents`, { ...f, version: version(app) });
                }}
              />
            ) : null}
          </RecordPanel>
          <RecordPanel title="Yêu cầu bổ sung">
            {rows(resource.data.informationRequests).length === 0 ? (
              <p>Chưa có yêu cầu bổ sung.</p>
            ) : null}
            {rows(resource.data.informationRequests).map((r) => (
              <div className="my-4" key={text(r, 'informationRequestId')}>
                <RecordFacts
                  value={r}
                  fields={{
                    message: 'Yêu cầu',
                    status: 'Trạng thái',
                    requestedAt: 'Ngày yêu cầu',
                    responseMessage: 'Phản hồi',
                    respondedAt: 'Ngày phản hồi',
                  }}
                />
                {!association &&
                isOwner &&
                editable &&
                app.status === 'NEED_MORE_INFO' &&
                r.status === 'OPEN' ? (
                  <RecordForm
                    key={`${r.informationRequestId}-${version(app)}`}
                    fields={[
                      {
                        key: 'responseMessage',
                        label: 'Phản hồi bổ sung',
                        required: true,
                        max: 4000,
                        kind: 'multiline',
                      },
                    ]}
                    busy={!resource.writable}
                    onSave={async (f) => {
                      await resource.mutate(
                        `${base}/information-requests/${r.informationRequestId}/respond`,
                        { ...f, version: version(app) },
                      );
                    }}
                  />
                ) : null}
              </div>
            ))}
          </RecordPanel>
          {!association && isOwner && editable ? (
            <Button
              disabled={!resource.writable || !canSubmitApplication(resource.data)}
              onClick={() =>
                void resource.mutate(
                  `${base}/${app.status === 'NEED_MORE_INFO' ? 'resubmit' : 'submit'}`,
                  { version: version(app) },
                )
              }
            >
              {app.status === 'NEED_MORE_INFO' ? 'Gửi lại hồ sơ' : 'Gửi xét duyệt'}
            </Button>
          ) : null}
          {association && app.status === 'SUBMITTED' ? (
            <RecordPanel title="Xét duyệt">
              <RecordForm
                fields={[
                  {
                    key: 'approvedTierId',
                    label: 'Mã hạng duyệt',
                    required: true,
                    kind: 'reference',
                  },
                  { key: 'decisionReason', label: 'Ghi chú', max: 2000, kind: 'multiline' },
                  {
                    key: 'membershipFeeDueAt',
                    label: 'Hạn thanh toán nếu có phí (ISO 8601)',
                    kind: 'instant',
                  },
                ]}
                initial={{ approvedTierId: app.requestedTierId }}
                busy={!resource.writable}
                label="Duyệt hồ sơ"
                onSave={async (f) => {
                  const outcome = await resource.mutate(`${base}/approve`, {
                    ...f,
                    version: version(app),
                  });
                  if (outcome.status === 'success') setResult(row(outcome.value));
                }}
              />
              <details className="my-4">
                <summary>Yêu cầu bổ sung</summary>
                <RecordForm
                  fields={[
                    {
                      key: 'message',
                      label: 'Nội dung yêu cầu',
                      required: true,
                      max: 4000,
                      kind: 'multiline',
                    },
                  ]}
                  busy={!resource.writable}
                  onSave={async (f) => {
                    await resource.mutate(`${base}/request-more-info`, {
                      ...f,
                      version: version(app),
                    });
                  }}
                />
              </details>
              <details>
                <summary>Từ chối hồ sơ</summary>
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
                  label="Từ chối"
                  onSave={async (f) => {
                    if (window.confirm(`Từ chối hồ sơ ${id}?`))
                      await resource.mutate(`${base}/reject`, { ...f, version: version(app) });
                  }}
                />
              </details>
            </RecordPanel>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
