import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { registrationApi } from '../api/companyApi';
import { text, type Row } from '@/shared/types/records';
import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';

export function RegistrationTimeline({
  registration,
  history,
  registrationId,
  documents,
}: {
  registration: Row;
  history: Row[];
  registrationId: string;
  documents?: Row[];
}) {
  const milestones = history.map((item) => ({
    at: text(item, 'changedAt'),
    submission: text(item, 'toStatus') === 'SUBMITTED',
    label: registrationStatusLabels[text(item, 'toStatus')] ?? 'Cập nhật hồ sơ',
    reason: text(item, 'reason'),
  }));
  const submittedAt = text(registration, 'submittedAt');
  if (
    submittedAt &&
    !history.some(
      (item) => text(item, 'toStatus') === 'SUBMITTED' && text(item, 'changedAt') === submittedAt,
    )
  ) {
    milestones.push({
      at: submittedAt,
      submission: true,
      label: registrationStatusLabels.SUBMITTED ?? 'Đã gửi hồ sơ',
      reason: '',
    });
  }
  const reviewedAt = text(registration, 'reviewedAt');
  const status = text(registration, 'status');
  if (
    reviewedAt &&
    ['APPROVED', 'NEED_MORE_INFO'].includes(status) &&
    !history.some(
      (item) => text(item, 'toStatus') === status && text(item, 'changedAt') === reviewedAt,
    )
  ) {
    milestones.push({
      at: reviewedAt,
      submission: false,
      label: registrationStatusLabels[status] ?? 'Đã xét duyệt',
      reason: text(registration, 'decisionReason'),
    });
  }
  if (registration.createdAt)
    milestones.push({
      at: text(registration, 'createdAt'),
      label: 'Tạo hồ sơ',
      reason: '',
      submission: false,
    });
  milestones.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  return milestones.length ? (
    <ol className="registration-timeline space-y-4 border-l-2 border-border pl-5">
      {milestones.map((item, index) => (
        <li key={index}>
          <p className="font-semibold">{item.label}</p>
          <time dateTime={item.at} className="text-caption text-fg-muted">
            {registrationDate(item.at)}
          </time>
          {item.submission && documents && (
            <SubmittedFiles registrationId={registrationId} at={item.at} documents={documents} />
          )}
          {item.reason ? <p className="mt-1 whitespace-pre-wrap">{item.reason}</p> : null}
        </li>
      ))}
    </ol>
  ) : (
    <p>Chưa có lịch sử.</p>
  );
}

function SubmittedFiles({
  registrationId,
  at,
  documents,
}: {
  registrationId: string;
  at: string;
  documents: Row[];
}) {
  const when = Date.parse(at);
  const files = documents.filter(
    (file) =>
      Date.parse(text(file, 'uploadedAt')) <= when &&
      (!file.removedAt || Date.parse(text(file, 'removedAt')) > when),
  );
  if (!files.length) return null;
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-primary">Giấy tờ đã gửi ({files.length})</summary>
      <ul className="divide-y divide-border">
        {files.map((file) => (
          <li
            key={text(file, 'documentId')}
            className="flex items-center justify-between gap-2 py-2"
          >
            <span className="min-w-0 break-words">
              {text(file, 'fileName')}
              {file.removedAt ? ' · Đã gỡ khỏi hồ sơ hiện tại' : ''}
            </span>
            <FilePreviewButton
              compact
              name={text(file, 'fileName')}
              load={(signal, page) =>
                registrationApi.viewDocument(
                  registrationId,
                  true,
                  text(file, 'documentId'),
                  signal,
                  page,
                )
              }
            />
          </li>
        ))}
      </ul>
    </details>
  );
}
