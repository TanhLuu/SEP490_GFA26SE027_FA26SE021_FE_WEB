import type { ReactNode } from 'react';
import { DetailList, StatusBadge, Timeline } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import type {
  AssociationRegistration,
  RegistrationDocument,
  RegistrationInformationRequest,
} from '../model/contracts';
import { billingPeriodLabel, informationRequestStatus, registrationStatus } from '../model/labels';

/** Registration fields as submitted by the applicant. */
export function RegistrationFieldsView({
  registration,
}: {
  registration: AssociationRegistration;
}) {
  const plan = registration.requestedPlanVersion;
  return (
    <DetailList
      items={[
        { label: 'Tên pháp lý', value: registration.legalName },
        { label: 'Tên viết tắt', value: registration.shortName },
        { label: 'Email liên hệ', value: registration.contactEmail },
        { label: 'Số điện thoại', value: registration.contactPhone },
        { label: 'Địa chỉ', value: registration.addressText, wide: true },
        { label: 'Người đại diện', value: registration.representativeName },
        { label: 'Email người đại diện', value: registration.representativeEmail },
        {
          label: 'Gói dịch vụ đã chọn',
          value: plan
            ? `${plan.planName} · phiên bản ${plan.versionNo} · ${formatMoney(plan.priceAmount, plan.currency) ?? ''} / ${billingPeriodLabel(plan.billingPeriod).toLowerCase()}`
            : null,
          wide: true,
        },
        { label: 'Ngày tạo', value: formatDateTime(registration.createdAt) },
        { label: 'Ngày nộp', value: formatDateTime(registration.submittedAt) },
      ]}
    />
  );
}

/** Status changes, newest first. */
export function RegistrationHistoryView({
  registration,
}: {
  registration: AssociationRegistration;
}) {
  const entries = [...registration.history]
    .sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt))
    .map((item) => ({
      id: item.associationRegistrationHistoryId,
      title: (
        <span className="flex flex-wrap items-center gap-2">
          {item.fromStatus ? `${registrationStatus(item.fromStatus).label} →` : 'Khởi tạo →'}
          <StatusBadge {...registrationStatus(item.toStatus)} />
        </span>
      ),
      meta: formatDateTime(item.changedAt),
      description: item.reason,
    }));
  if (entries.length === 0) {
    return <p className="text-body text-fg-secondary">Chưa có thay đổi trạng thái.</p>;
  }
  return <Timeline label="Lịch sử hồ sơ" entries={entries} />;
}

export interface InformationRequestListProps {
  requests: readonly RegistrationInformationRequest[];
  /** Rendered under an OPEN request (for example the applicant's response form). */
  renderOpenAction?: (request: RegistrationInformationRequest) => ReactNode;
}

/** Review rounds requested by SUPER_ADMIN and the applicant's responses. */
export function InformationRequestList({
  requests,
  renderOpenAction,
}: InformationRequestListProps) {
  if (requests.length === 0) {
    return <p className="text-body text-fg-secondary">Chưa có yêu cầu bổ sung thông tin.</p>;
  }
  const sorted = [...requests].sort(
    (a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt),
  );
  return (
    <ul className="flex flex-col gap-3">
      {sorted.map((request) => {
        const status = informationRequestStatus(request.status);
        return (
          <li
            key={request.informationRequestId}
            className="flex flex-col gap-3 rounded-md border border-border p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption text-fg-muted">
                Yêu cầu lúc {formatDateTime(request.requestedAt)}
              </p>
              <StatusBadge label={status.label} tone={status.tone} />
            </div>
            <p className="whitespace-pre-line break-words text-body text-fg">
              {request.requestMessage}
            </p>
            {request.responseMessage ? (
              <div className="rounded-md bg-subtle p-3">
                <p className="text-caption text-fg-muted">
                  Phản hồi lúc {formatDateTime(request.respondedAt)}
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-body text-fg">
                  {request.responseMessage}
                </p>
              </div>
            ) : null}
            {request.status === 'OPEN' && renderOpenAction ? renderOpenAction(request) : null}
          </li>
        );
      })}
    </ul>
  );
}

export interface DocumentListProps {
  documents: readonly RegistrationDocument[];
  renderAction?: (document: RegistrationDocument) => ReactNode;
}

/**
 * Document metadata only. Platform stores a declared object reference; there is no upload or
 * download API, so no file link is offered.
 */
export function DocumentList({ documents, renderAction }: DocumentListProps) {
  if (documents.length === 0) {
    return <p className="text-body text-fg-secondary">Chưa khai báo tài liệu nào.</p>;
  }
  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      {documents.map((document) => (
        <li
          key={document.associationRegistrationDocumentId}
          className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="min-w-0">
            <p className="break-words text-body font-medium text-fg">{document.fileName}</p>
            <p className="text-caption text-fg-secondary">
              Loại: {document.documentType}
              {document.mimeType ? ` · ${document.mimeType}` : ''} · khai báo{' '}
              {formatDateTime(document.createdAt)}
            </p>
            <p className="break-all text-caption text-fg-muted">
              Mã tham chiếu: {document.objectKey}
            </p>
          </div>
          {renderAction ? renderAction(document) : null}
        </li>
      ))}
    </ul>
  );
}
